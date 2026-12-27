"use strict";

// ------------------   CURSOR    ----------------------
function ip_cursor() {
	if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
		return;
	}
	var inner = ip_one('.cursor-inner');
	var outer = ip_one('.cursor-outer');
	if (!inner || !outer) {
		return;
	}
	var hoverSelector = 'a, button, .ip_teaser';
	var freeze = false;
	var parked = true;
	// ip-dot.svg viewBox 0 0 180 180; the period is <circle cx="139" cy="135">.
	var DOT_X = 139 / 180;
	var DOT_Y = 135 / 180;

	function place(x, y) {
		if (!freeze) {
			outer.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
		}
		inner.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
	}

	function setHover(on) {
		inner.classList.toggle('cursor-hover', !!on);
		outer.classList.toggle('cursor-hover', !!on);
	}

	function hoverAt(x, y) {
		var el = document.elementFromPoint(x, y);
		setHover(el && el.closest && el.closest(hoverSelector));
	}

	function parkOnLogoDot() {
		var mark = ip_one('.logo-mark');
		var x = 0;
		var y = 0;
		if (mark) {
			var rect = mark.getBoundingClientRect();
			if (rect.width > 0 && rect.height > 0) {
				x = rect.left + rect.width * DOT_X;
				y = rect.top + rect.height * DOT_Y;
			}
		}
		place(x, y);
		// The curtain sits above the logo at first paint, so hit-testing
		// would miss the home link. The mark itself is inside that link.
		if (mark && mark.closest && mark.closest(hoverSelector)) {
			setHover(true);
		} else {
			hoverAt(x, y);
		}
	}

	window.addEventListener('mousemove', function (s) {
		parked = false;
		place(s.clientX, s.clientY);
		hoverAt(s.clientX, s.clientY);
	});
	document.body.addEventListener('mouseover', function (e) {
		if (e.target.closest && e.target.closest(hoverSelector)) {
			setHover(true);
		}
	});
	document.body.addEventListener('mouseout', function (e) {
		var matched = e.target.closest && e.target.closest(hoverSelector);
		if (!matched) {
			return;
		}
		setHover(false);
	});
	window.addEventListener('resize', function () {
		if (parked) {
			parkOnLogoDot();
		}
	});
	parkOnLogoDot();
	inner.style.visibility = 'visible';
	outer.style.visibility = 'visible';
}
