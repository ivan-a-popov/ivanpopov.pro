"use strict";

// ------------------   CURSOR    ----------------------
function ip_cursor() {
	if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
		return;
	}
	function bind() {
		window.removeEventListener('pointermove', bind);
		var inner = ip_one('.cursor-inner');
		var outer = ip_one('.cursor-outer');
		if (!inner || !outer) {
			return;
		}
		var hoverSelector = 'a, button, .ip_teaser';
		var freeze = false;
		window.addEventListener('mousemove', function (s) {
			if (!freeze) {
				outer.style.transform = 'translate(' + s.clientX + 'px, ' + s.clientY + 'px)';
			}
			inner.style.transform = 'translate(' + s.clientX + 'px, ' + s.clientY + 'px)';
		});
		document.body.addEventListener('mouseover', function (e) {
			if (e.target.closest && e.target.closest(hoverSelector)) {
				inner.classList.add('cursor-hover');
				outer.classList.add('cursor-hover');
			}
		});
		document.body.addEventListener('mouseout', function (e) {
			var matched = e.target.closest && e.target.closest(hoverSelector);
			if (!matched) {
				return;
			}
			inner.classList.remove('cursor-hover');
			outer.classList.remove('cursor-hover');
		});
		inner.style.visibility = 'visible';
		outer.style.visibility = 'visible';
	}
	window.addEventListener('pointermove', bind, { once: true, passive: true });
}
