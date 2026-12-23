#!/usr/bin/env python3
"""Minify CSS/JS and cache-bust asset references in HTML pages.

CSS: drop comments, collapse whitespace, strip spaces around { } ; : , >
while leaving calc()/clamp() +/- spaces and quoted urls intact.

JS: tokenize (comments, strings, regex vs division), drop comments, emit
tokens with spaces only when needed, and insert a semicolon where a
newline in the source would have triggered ASI. No renaming.

Run with no arguments from the site root (or any cwd – the script cds to
its own directory). Edit the sources (style.css, phone.css, landing.css, and
every static/js/*.js), not the *.min.* files. Stamps root index.html, 404.html,
and every */index.html landing. Understands both static/... and /static/... hrefs.

style.css, phone.css, and every static/js/*.js source are not written to
*.min.* files: index.html embeds their minified text between
<!-- INLINE:<path> --> and <!-- /INLINE:<path> --> markers (as <style> /
<script>). phone.css is inlined after style.css so the phone overrides win.
Everything between the markers is replaced on every run; the markers
themselves are the only thing to keep. landing.css is still written to
landing.min.css and linked.
"""
from __future__ import annotations

import hashlib
import os
import re
import sys
from pathlib import Path

OPS = (
    "...", ">>>=", "===", "!==", ">>>", "<<=", ">>=", "**=", "&&=", "||=", "??=",
    "**", "&&", "||", "??", "==", "!=", "<=", ">=", "++", "--", "<<", ">>",
    "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "=>", "?.",
)
OPS = tuple(sorted(OPS, key=len, reverse=True))

PREFIX_KW = {
    "return", "throw", "delete", "void", "typeof", "new", "yield", "await",
    "case", "else", "do", "var", "let", "const", "function", "class",
    "in", "instanceof", "of", "extends",
}
RESTRICT_KW = {"return", "throw", "break", "continue"}
REGEX_KW = PREFIX_KW | {"else", "do"}
CONTROL_KW = {"if", "for", "while", "with", "catch", "switch", "function"}
AFTER_BRACE = {"else", "catch", "finally", "while"}
BINARY = {
    "+", "-", "*", "/", "%", "&", "|", "^", "?", ":", ",", ".",
    "=", "<", ">", "**", "&&", "||", "??", "==", "!=", "<=", ">=",
    "<<", ">>", ">>>", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=",
    "**=", "&&=", "||=", "??=", "=>", "?.", "...",
}


class Tok:
    __slots__ = ("kind", "value", "nl_before", "paren")

    def __init__(self, kind: str, value: str, nl_before: bool = False, paren: str = ""):
        self.kind = kind
        self.value = value
        self.nl_before = nl_before
        self.paren = paren


def _read_string(src: str, i: int) -> tuple[str, int]:
    q = src[i]
    n = len(src)
    j = i + 1
    while j < n:
        c = src[j]
        if c == "\\":
            j += 2
            continue
        if c == q:
            return src[i : j + 1], j + 1
        if c == "\n" and q != "`":
            return src[i:j], j
        j += 1
    return src[i:], n


def _read_regex(src: str, i: int) -> tuple[str, int]:
    n = len(src)
    j = i + 1
    in_class = False
    while j < n:
        c = src[j]
        if c == "\\":
            j += 2
            continue
        if c == "[" and not in_class:
            in_class = True
            j += 1
            continue
        if c == "]" and in_class:
            in_class = False
            j += 1
            continue
        if c == "/" and not in_class:
            j += 1
            while j < n and src[j] in "gimsuyvd":
                j += 1
            return src[i:j], j
        if c == "\n":
            break
        j += 1
    return "/", i + 1


def _read_number(src: str, i: int) -> tuple[str, int]:
    n = len(src)
    j = i
    if src.startswith(("0x", "0X"), j):
        j += 2
        while j < n and src[j] in "0123456789abcdefABCDEF":
            j += 1
        return src[i:j], j
    if src[j] == ".":
        j += 1
        while j < n and src[j].isdigit():
            j += 1
    else:
        while j < n and src[j].isdigit():
            j += 1
        if j < n and src[j] == ".":
            j += 1
            while j < n and src[j].isdigit():
                j += 1
    if j < n and src[j] in "eE":
        j += 1
        if j < n and src[j] in "+-":
            j += 1
        while j < n and src[j].isdigit():
            j += 1
    return src[i:j], j


def _slash_is_regex(prev: Tok | None) -> bool:
    if prev is None:
        return True
    if prev.kind == "punct":
        if prev.value in (")", "]", "++", "--"):
            return False
        return True
    if prev.kind == "ident":
        return prev.value in REGEX_KW
    return False


def tokenize_js(src: str) -> list[Tok]:
    tokens: list[Tok] = []
    i, n = 0, len(src)
    pending_nl = False
    paren_stack: list[str] = []

    def emit(kind: str, value: str, paren: str = "") -> Tok:
        nonlocal pending_nl
        tok = Tok(kind, value, pending_nl, paren)
        pending_nl = False
        tokens.append(tok)
        return tok

    while i < n:
        c = src[i]
        if c in " \t\r\n":
            if c == "\n" or c == "\r":
                pending_nl = True
            i += 1
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "/":
            j = src.find("\n", i + 2)
            if j < 0:
                break
            pending_nl = True
            i = j + 1
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "*":
            j = src.find("*/", i + 2)
            if j < 0:
                break
            if "\n" in src[i:j]:
                pending_nl = True
            i = j + 2
            continue
        if c in "'\"" or c == "`":
            s, i = _read_string(src, i)
            emit("string", s)
            continue
        if c == "/" and _slash_is_regex(tokens[-1] if tokens else None):
            s, i = _read_regex(src, i)
            emit("regex", s)
            continue
        if c.isdigit() or (c == "." and i + 1 < n and src[i + 1].isdigit()):
            s, i = _read_number(src, i)
            emit("number", s)
            continue
        if c.isalpha() or c in "_$":
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] in "_$"):
                j += 1
            emit("ident", src[i:j])
            i = j
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "=":
            emit("punct", "/=")
            i += 2
            continue
        matched = None
        for op in OPS:
            if src.startswith(op, i):
                matched = op
                break
        if matched:
            emit("punct", matched)
            i += len(matched)
            continue
        if c == "(":
            prev = tokens[-1] if tokens else None
            kind = "group"
            if prev and prev.kind == "ident" and prev.value in CONTROL_KW:
                kind = "control" if prev.value != "function" else "function"
            paren_stack.append(kind)
            emit("punct", "(")
            i += 1
            continue
        if c == ")":
            kind = paren_stack.pop() if paren_stack else "group"
            emit("punct", ")", kind)
            i += 1
            continue
        emit("punct", c)
        i += 1
    return tokens


def _is_word(tok: Tok) -> bool:
    return tok.kind in ("ident", "number")


def _needs_space(a: Tok, b: Tok) -> bool:
    if _is_word(a) and _is_word(b):
        return True
    if a.kind == "punct" and b.kind == "punct":
        if a.value == "+" and b.value.startswith("+"):
            return True
        if a.value == "-" and b.value.startswith("-"):
            return True
        if a.value == "/" and b.value.startswith("/"):
            return True
    if a.kind == "punct" and a.value == "/" and b.kind == "regex":
        return True
    return False


def _can_continue(a: Tok, b: Tok) -> bool:
    if a.kind == "punct":
        if a.value in "{;,":
            return True
        if a.value in ("(", "[", *BINARY):
            return True
        if a.value == ")":
            if b.kind == "punct" and (
                b.value in ("{", "=>", ".", "[", "(", ",", ";", ")", "]", "}", "++", "--")
                or b.value in BINARY
            ):
                return True
            if a.paren in ("control", "function") and (
                b.kind == "ident" or (b.kind == "punct" and b.value in ("{", "=>"))
            ):
                return True
            return False
        if a.value == "}":
            return True
        if a.value == "]":
            return b.kind == "punct" and (
                b.value in ("(", "[", ".", "?.", "++", "--", ",", ";", ")", "]", "}")
                or b.value in BINARY
            )
        if a.value in ("++", "--"):
            return b.kind == "punct" and (
                b.value in (")", "]", "}", ",", ";") or b.value in BINARY
            )
        return False
    if a.kind == "ident" and a.value in PREFIX_KW:
        return True
    if a.kind in ("ident", "number", "string", "regex"):
        if b.kind != "punct":
            return False
        return b.value in (
            "(", "[", ".", "?.", "++", "--", ",", ";", ")", "]", "}", "=>", "?", ":"
        ) or b.value in BINARY
    return False


def minify_js(src: str) -> str:
    tokens = tokenize_js(src)
    out: list[str] = []
    prev: Tok | None = None
    for tok in tokens:
        if prev is not None:
            if tok.nl_before:
                if prev.kind == "ident" and prev.value in RESTRICT_KW:
                    if not (tok.kind == "punct" and tok.value in ";}"):
                        out.append(";")
                        prev = Tok("punct", ";")
                elif tok.kind == "punct" and tok.value in ("++", "--"):
                    if prev.kind in ("ident", "number", "string", "regex") or (
                        prev.kind == "punct" and prev.value in (")", "]")
                    ):
                        out.append(";")
                        prev = Tok("punct", ";")
                if prev.kind == "punct" and prev.value == ";" and tok.kind == "punct" and tok.value == ";":
                    pass
                elif not _can_continue(prev, tok):
                    if not (prev.kind == "punct" and prev.value in "{};"):
                        out.append(";")
                        prev = Tok("punct", ";")
                    if _needs_space(prev, tok):
                        out.append(" ")
                elif _needs_space(prev, tok):
                    out.append(" ")
            elif _needs_space(prev, tok):
                out.append(" ")
        out.append(tok.value)
        prev = tok
    return "".join(out)


def minify_css(src: str) -> str:
    parts: list[str] = []
    i, n = 0, len(src)
    while i < n:
        c = src[i]
        if c == "/" and i + 1 < n and src[i + 1] == "*":
            j = src.find("*/", i + 2)
            i = n if j < 0 else j + 2
            if not parts or parts[-1] != " ":
                parts.append(" ")
            continue
        if c in "'\"":
            s, i = _read_string(src, i)
            parts.append(s)
            continue
        if c.isspace():
            if not parts or parts[-1] != " ":
                parts.append(" ")
            i += 1
            while i < n and src[i].isspace():
                i += 1
            continue
        parts.append(c)
        i += 1

    s = "".join(parts)
    out: list[str] = []
    i, n = 0, len(s)
    eat = set("{};:,>")
    while i < n:
        c = s[i]
        if c in "'\"":
            q, i = _read_string(s, i)
            out.append(q)
            continue
        if c == " " and i + 1 < n and s[i + 1] in eat:
            i += 1
            continue
        if c in eat:
            out.append(c)
            i += 1
            while i < n and s[i] == " ":
                i += 1
            continue
        out.append(c)
        i += 1

    result: list[str] = []
    i = 0
    body = "".join(out)
    n = len(body)
    in_str = ""
    while i < n:
        c = body[i]
        if in_str:
            result.append(c)
            if c == "\\" and i + 1 < n:
                result.append(body[i + 1])
                i += 2
                continue
            if c == in_str:
                in_str = ""
            i += 1
            continue
        if c in "'\"":
            in_str = c
            result.append(c)
            i += 1
            continue
        if c == ";" and i + 1 < n and body[i + 1] == "}":
            i += 1
            continue
        result.append(c)
        i += 1
    return "".join(result).strip()


def _core(tokens: list[Tok]) -> list[tuple[str, str]]:
    return [(t.kind, t.value) for t in tokens if not (t.kind == "punct" and t.value == ";")]


def minify_js_checked(path: Path) -> str:
    src = path.read_text(encoding="utf-8")
    mini = minify_js(src)
    orig = _core(tokenize_js(src))
    got = _core(tokenize_js(mini))
    if orig != got:
        for i, (a, b) in enumerate(zip(orig, got)):
            if a != b:
                raise SystemExit(f"{path}: token {i} {a!r} -> {b!r}")
        raise SystemExit(f"{path}: token count {len(orig)} -> {len(got)}")
    if not mini.strip():
        raise SystemExit(f"{path}: empty minify")
    return mini


def _require(path: Path) -> Path:
    if not path.is_file():
        raise SystemExit(f"error: {path} not found")
    return path


_ASSET_RE = re.compile(
    r'(?:href|src)="(/?static/[^"?]+\.(?:css|js))'
    r'|(?:href|src|srcset|data-popup-img|data-partner-popup-logo)="(/?static/img/[^"?#\s>]+)'
    r'|href="(/?favicon\.ico)"'
)


def _stamp(html: str) -> str:
    assets = sorted({part for groups in _ASSET_RE.findall(html) for part in groups if part})
    stamps: dict[str, str] = {}
    for asset in assets:
        path = Path(asset.lstrip("/"))
        if not path.is_file():
            print(f"skip (missing): {asset}", file=sys.stderr)
            continue
        digest = hashlib.md5(path.read_bytes()).hexdigest()[:8]
        stamps[asset] = digest
        html = re.sub(
            r'((?:href|src|srcset|data-popup-img|data-partner-popup-logo)=")'
            + re.escape(asset)
            + r'(?:\?v=[0-9a-f]+)?"',
            rf'\1{asset}?v={digest}"',
            html,
        )
        print(f"stamped {asset} -> ?v={digest}")
    nginx_path = Path("nginx.conf")
    if stamps and nginx_path.is_file():
        nginx = nginx_path.read_text(encoding="utf-8")
        updated = nginx
        for asset, digest in stamps.items():
            nginx_asset = asset if asset.startswith("/") else "/" + asset
            updated = re.sub(
                re.escape(nginx_asset) + r"(?:\?v=[0-9a-f]+)?",
                f"{nginx_asset}?v={digest}",
                updated,
            )
        if updated != nginx:
            nginx_path.write_text(updated, encoding="utf-8")
            print(f"stamped {nginx_path}")
    return html


# Minified and embedded into index.html instead of being linked.
# Order is cascade order: phone.css must follow style.css.
_INLINE_CSS = (
    Path("static/css/style.css"),
    Path("static/css/preloader.css"),
    Path("static/css/dock.css"),
    Path("static/css/phone.css"),
)

# Minified and linked css
_CSS_SOURCES = (
    Path("static/css/landing.css"),
)

def _inline_js_sources() -> tuple[Path, ...]:
    """Every static/js/*.js source. Generated *.min.js files are not sources."""
    return tuple(sorted(
        p for p in Path("static/js").glob("*.js")
        if p.is_file() and not p.name.endswith(".min.js")
    ))


_INLINE_RE = re.compile(
    r"([ \t]*)<!-- INLINE:(?P<name>[^\s>]+) -->.*?<!-- /INLINE:(?P=name) -->",
    re.S,
)


def _min_path(path: Path) -> Path:
    return path.with_name(f"{path.stem}.min{path.suffix}")


def _inline_block(src: Path, mini: str, indent: str) -> str:
    """Wrap minified text in <style>/<script>; refuse content that would end it early."""
    tag = "style" if src.suffix == ".css" else "script"
    if f"</{tag}" in mini.lower() or "<!--" in mini:
        raise SystemExit(f"{src}: contains '</{tag}' or '<!--', cannot inline safely")
    name = src.as_posix()
    return (
        f"{indent}<!-- INLINE:{name} -->\n"
        f"{indent}<{tag}>{mini}</{tag}>\n"
        f"{indent}<!-- /INLINE:{name} -->"
    )


def _html_files() -> list[Path]:
    files = [Path("index.html"), Path("404.html")]
    files.extend(sorted(p for p in Path(".").glob("*/index.html") if p.is_file()))
    return files


def _rewrite_min_refs(html: str) -> str:
    for src in _CSS_SOURCES:
        dest = _min_path(src)
        rel = src.as_posix()
        minrel = dest.as_posix()
        html = html.replace(f'href="{rel}"', f'href="{minrel}"')
        html = html.replace(f'href="/{rel}"', f'href="/{minrel}"')
    return html


# critical.js cannot read these with getComputedStyle (forced reflow).
# The names are the CSS custom property and the JS constant that must match.
_PRELOADER_TIMING = (
    ("--preloader-grow-half-ms", "GROW_HALF_MS"),
    ("--preloader-blink-ms", "BLINK_MS"),
    ("--preloader-grow-full-ms", "GROW_FULL_MS"),
    ("--preloader-peel-ms", "PEEL_MS"),
)


def _check_preloader_timings() -> None:
    css = Path("static/css/style.css").read_text(encoding="utf-8")
    js = Path("static/js/critical.js").read_text(encoding="utf-8")
    for css_name, js_name in _PRELOADER_TIMING:
        css_m = re.search(rf"{re.escape(css_name)}\s*:\s*(\d+)\s*;", css)
        js_m = re.search(rf"\b{js_name}\s*=\s*(\d+)\s*;", js)
        css_v = css_m.group(1) if css_m else None
        js_v = js_m.group(1) if js_m else None
        if css_v is None or css_v != js_v:
            raise SystemExit(
                f"preloader timing drift: {css_name}={css_v or 'missing'} in style.css, "
                f"{js_name}={js_v or 'missing'} in critical.js"
            )


def build() -> None:
    _check_preloader_timings()
    html_paths = [_require(p) for p in _html_files()]
    inline_js = _inline_js_sources()
    if not inline_js:
        raise SystemExit("error: no static/js/*.js sources")
    for src in (*_CSS_SOURCES, *_INLINE_CSS, *inline_js):
        _require(src)

    inline: dict[str, tuple[Path, str]] = {}
    for src in _INLINE_CSS:
        inline[src.as_posix()] = (src, minify_css(src.read_text(encoding="utf-8")))
    for src in inline_js:
        inline[src.as_posix()] = (src, minify_js_checked(src))
    for name, (_, mini) in inline.items():
        print(f"minified {name} ({len(mini)} bytes, inlined)")

    for src in _CSS_SOURCES:
        dest = _min_path(src)
        dest.write_text(minify_css(src.read_text(encoding="utf-8")) + "\n", encoding="utf-8")
        print(f"wrote {dest} ({dest.stat().st_size} bytes)")

    for html_path in html_paths:
        html = html_path.read_text(encoding="utf-8")
        # Mask inlined blocks so _stamp() only touches real references, never
        # src="static/img/..." strings that live inside the embedded code.
        found: dict[str, str] = {}

        def mask(m: re.Match) -> str:
            found[m["name"]] = m[1]
            return f"{m[1]}<!--@@INLINE:{m['name']}@@-->"

        html = _INLINE_RE.sub(mask, html)
        html = _stamp(_rewrite_min_refs(html))
        if html_path == Path("index.html"):
            missing = set(inline) - set(found)
            if missing:
                raise SystemExit(f"{html_path}: missing INLINE markers for {sorted(missing)}")
        for name, indent in found.items():
            if name not in inline:
                raise SystemExit(f"{html_path}: unknown INLINE marker {name}")
            src, mini = inline[name]
            html = html.replace(
                f"{indent}<!--@@INLINE:{name}@@-->", _inline_block(src, mini, indent)
            )
        html_path.write_text(html, encoding="utf-8")
        print(f"stamped {html_path}")


def main() -> None:
    if len(sys.argv) > 1:
        sys.exit("usage: minify.py")
    os.chdir(Path(__file__).resolve().parent)
    build()


if __name__ == "__main__":
    main()
