"use strict";

// Bumped when a modal opens so pending section-focus callbacks are ignored.
var ip_section_focus_token = 0;
// Element to restore focus to after any modal closes.
var ip_modal_return_focus = null;

// ----------  TINY DOM HELPERS  ----------
function ip_ready(fn) {
	if (document.readyState !== 'loading') {
		fn();
	} else {
		document.addEventListener('DOMContentLoaded', fn);
	}
}
function ip_all(selector, context) {
	return [...(context || document).querySelectorAll(selector)];
}
function ip_one(selector, context) {
	return (context || document).querySelector(selector);
}
// Resolve "#about" → the .ip_section node. Rejects selector-like hashes so
// location.hash is never fed to querySelector (invalid fragments throw and
// would abort ip_ready).
function ip_section_from_href(href) {
	if (!href || href.charAt(0) !== '#') {
		return null;
	}
	var id = href.slice(1);
	if (!id || !/^[A-Za-z][\w-]*$/.test(id)) {
		return null;
	}
	var el = document.getElementById(id);
	if (!el || !el.classList.contains('ip_section')) {
		return null;
	}
	return el;
}
function ip_add_classes(el, str) {
	if (!el || !str) { return; }
	str.split(/\s+/).forEach(function (c) { if (c) { el.classList.add(c); } });
}
function ip_remove_classes(el, str) {
	if (!el || !str) { return; }
	str.split(/\s+/).forEach(function (c) { if (c) { el.classList.remove(c); } });
}
