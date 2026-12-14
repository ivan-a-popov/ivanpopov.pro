"use strict";

// -------------  CONTACT DOCK (off-home envelope)  ---------------
// Hidden on #home, where the contact icons sit in the copy – except while
// the price popup covers that row. Section change: the dock dims while the
// page rolls (is-transit) and settles when the new section lands. The strip
// opens 500ms after a popup closes or a subsection collapses back to closed
// – not when one subsection replaces another, and not when the reader
// reaches the end of a section. Hover and a tap on the envelope open it the
// same way. Nothing keeps it open: it holds while the pointer is on it or a
// contact link has focus, otherwise it folds.
var ip_dock_land = null;
var ip_dock_fold_timer = null;
// Mouse is over the dock. The hold timer does not run while this is set.
var ip_dock_hover = false;
// Tab moved focus. A pointer tap also focuses a link, and that must not
// hold the strip open after the finger is gone.
var ip_dock_keynav = false;
// Matches .animated { animation-duration: 1.2s } – fallback if animationend misses.
var IP_SECTION_ROLL_MS = 1200;
// Dock fade-in when there is no roll (deep-link instant land).
var IP_DOCK_FADE_MS = 280;
// Unattended open, counted from the start of the unfold. Fold is the
// closed-state transition.
var IP_DOCK_HOLD_MS = 2500;
var IP_DOCK_DEMO_DELAY_MS = 500;
var ip_dock_demo_timer = null;
// Price card is .3s delayed then moves for .3s, so it has landed at 600ms.
// The envelope follows a little after that, then scales out on close.
var IP_DOCK_PRICE_ARRIVE_MS = 760;
var IP_DOCK_PRICE_EXIT_MS = 260;
var ip_dock_summon_timer = null;

function ip_contact_dock_el() {
	return ip_one('.ip_contact_dock');
}
function ip_price_popup_open() {
	return !!ip_one('.ip_modalbox.opened.ip_modalbox--price');
}
function ip_contact_dock_clear_summon() {
	if (ip_dock_summon_timer) {
		clearTimeout(ip_dock_summon_timer);
		ip_dock_summon_timer = null;
	}
}
function ip_contact_dock_end_summon(dock) {
	if (!dock || !dock.classList.contains('is-summon')) {
		return;
	}
	// is-concealed snaps the shell hidden with no transition. Flush that
	// style before dropping the class: a pre-paint removal lets the bar's
	// resting transition run from the tucked size back to full size, so the
	// envelope flashes in again for a moment.
	dock.classList.add('is-concealed');
	dock.classList.remove('is-summon', 'is-summon-ready', 'is-summon-in');
	void dock.offsetWidth;
	dock.classList.remove('is-concealed');
}
// Hold the envelope at the corner until the price card has landed, then
// grow it into place. Reduced motion skips the wait.
function ip_contact_dock_summon_price() {
	var dock = ip_contact_dock_el();
	if (!dock) {
		return;
	}
	ip_contact_dock_clear_summon();
	dock.classList.remove('is-concealed', 'is-summon-in', 'is-summon-ready');
	dock.classList.add('is-summon');
	if (!ip_contact_dock_motion_ok()) {
		dock.classList.add('is-summon-ready', 'is-summon-in');
		return;
	}
	void dock.offsetWidth;
	dock.classList.add('is-summon-ready');
	ip_dock_summon_timer = setTimeout(function () {
		ip_dock_summon_timer = null;
		if (!ip_price_popup_open()) {
			return;
		}
		dock.classList.add('is-summon-in');
	}, IP_DOCK_PRICE_ARRIVE_MS);
}
function ip_contact_dock_dismiss_price() {
	var dock = ip_contact_dock_el();
	ip_contact_dock_clear_summon();
	if (!dock || !dock.classList.contains('is-summon')) {
		return;
	}
	if (!ip_contact_dock_motion_ok() || !dock.classList.contains('is-summon-in')) {
		ip_contact_dock_end_summon(dock);
		return;
	}
	dock.classList.remove('is-summon-in');
	ip_dock_summon_timer = setTimeout(function () {
		ip_dock_summon_timer = null;
		ip_contact_dock_end_summon(dock);
	}, IP_DOCK_PRICE_EXIT_MS);
}
function ip_contact_dock_unland() {
	if (!ip_dock_land) {
		return;
	}
	if (ip_dock_land.onEnd) {
		ip_dock_land.section.removeEventListener('animationend', ip_dock_land.onEnd);
	}
	clearTimeout(ip_dock_land.timer);
	ip_dock_land = null;
}
function ip_contact_dock_motion_ok() {
	return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function ip_contact_dock_clear_fold() {
	if (ip_dock_fold_timer) {
		clearTimeout(ip_dock_fold_timer);
		ip_dock_fold_timer = null;
	}
}
function ip_contact_dock_fold_if_idle() {
	ip_dock_fold_timer = null;
	if (ip_dock_hover) {
		return;
	}
	var dock = ip_contact_dock_el();
	if (!dock || !dock.classList.contains('is-open')) {
		return;
	}
	// Keyboard focus on a contact link holds the strip. The envelope button
	// stays focused after a tap, and a tapped link does too – neither holds.
	var actions = ip_one('.ip_contact_dock__actions', dock);
	if (ip_dock_keynav && actions && actions.contains(document.activeElement)) {
		return;
	}
	ip_contact_dock_set_open(false);
}
// Hover, a tap, and the demo share this. A pointer on the dock holds it.
function ip_contact_dock_schedule_fold() {
	ip_contact_dock_clear_fold();
	if (ip_dock_hover) {
		return;
	}
	var dock = ip_contact_dock_el();
	if (!dock || !dock.classList.contains('is-open')) {
		return;
	}
	ip_dock_fold_timer = setTimeout(ip_contact_dock_fold_if_idle, IP_DOCK_HOLD_MS);
}
function ip_contact_dock_cancel_demo() {
	if (ip_dock_demo_timer) {
		clearTimeout(ip_dock_demo_timer);
		ip_dock_demo_timer = null;
	}
}
// After a popup or a subsection finishes closing. Hover and a click still
// open immediately; this only delays the unattended strip.
function ip_contact_dock_schedule_demo() {
	ip_contact_dock_cancel_demo();
	if (!document.documentElement.classList.contains('ip-off-home')) {
		return;
	}
	ip_dock_demo_timer = setTimeout(function () {
		ip_dock_demo_timer = null;
		if (ip_one('.ip_modalbox.opened')) {
			return;
		}
		var section = ip_one('.ip_section.active');
		if (section && section.querySelector('.ip_teaser.is-open')) {
			return;
		}
		ip_contact_dock_reveal(true);
	}, IP_DOCK_DEMO_DELAY_MS);
}
function ip_contact_dock_set_open(open) {
	var dock = ip_contact_dock_el();
	if (!dock) {
		return;
	}
	var toggle = ip_one('.ip_contact_dock__toggle', dock);
	var actions = ip_one('.ip_contact_dock__actions', dock);
	if (!open) {
		dock.classList.remove('is-demo');
		ip_contact_dock_clear_fold();
	}
	dock.classList.toggle('is-open', open);
	if (toggle) {
		toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
		toggle.setAttribute('aria-label', open ? 'Свернуть' : 'Написать');
	}
	if (actions) {
		if (open) {
			actions.removeAttribute('inert');
			actions.setAttribute('aria-hidden', 'false');
		} else {
			actions.setAttribute('inert', '');
			actions.setAttribute('aria-hidden', 'true');
		}
	}
}
// Full strip, then fold unless the pointer is already on it.
// demo: slower open (is-demo) used after a popup or subsection closes.
function ip_contact_dock_reveal(demo) {
	var dock = ip_contact_dock_el();
	var priceHome = ip_price_popup_open();
	if (!document.documentElement.classList.contains('ip-off-home') && !priceHome) {
		return;
	}
	if (!dock || dock.classList.contains('is-open') || dock.classList.contains('is-transit')) {
		return;
	}
	if (ip_one('.ip_modalbox.opened') && !priceHome) {
		return;
	}
	if (!ip_contact_dock_motion_ok()) {
		return;
	}
	dock.classList.toggle('is-demo', !!demo);
	ip_contact_dock_set_open(true);
	if (!ip_dock_hover) {
		ip_contact_dock_schedule_fold();
	}
}
function ip_contact_dock_land(section) {
	var dock = ip_contact_dock_el();
	if (!dock || !section) {
		return;
	}
	var rolling = section.classList.contains('animated');
	function settle() {
		ip_contact_dock_unland();
		dock.classList.remove('is-transit');
		// Sticky :hover after a tap must not count. Only a real mouse hold.
		if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && dock.matches(':hover')) {
			ip_dock_hover = true;
			ip_contact_dock_reveal();
		}
	}
	function onEnd(e) {
		if (e.target === section && String(e.animationName).indexOf('rollIn') === 0) {
			settle();
		}
	}
	dock.classList.toggle('is-transit', rolling);
	ip_dock_land = {
		section: section,
		onEnd: rolling ? onEnd : null,
		timer: setTimeout(settle, rolling ? IP_SECTION_ROLL_MS + 50 : IP_DOCK_FADE_MS)
	};
	if (rolling) {
		section.addEventListener('animationend', onEnd);
	}
}
function ip_contact_dock_on_section(href) {
	var offHome = href !== '#home';
	document.documentElement.classList.toggle('ip-off-home', offHome);
	ip_contact_dock_cancel_demo();
	ip_contact_dock_clear_summon();
	ip_contact_dock_end_summon(ip_contact_dock_el());
	ip_contact_dock_unland();
	ip_contact_dock_set_open(false);
	if (!offHome) {
		var dock = ip_contact_dock_el();
		if (dock) {
			dock.classList.remove('is-transit');
		}
		return;
	}
	ip_contact_dock_land(ip_section_from_href(href));
}
function ip_contact_dock_bind() {
	var dock = ip_contact_dock_el();
	if (!dock) {
		return;
	}
	var toggle = ip_one('.ip_contact_dock__toggle', dock);
	if (toggle) {
		toggle.addEventListener('click', function (e) {
			e.preventDefault();
			ip_contact_dock_cancel_demo();
			if (dock.classList.contains('is-open')) {
				ip_contact_dock_set_open(false);
			} else {
				dock.classList.remove('is-demo');
				ip_contact_dock_set_open(true);
				ip_contact_dock_schedule_fold();
			}
		});
	}
	// Mouse hover opens the full strip and holds it. Touch fires pointerleave
	// right after pointerup, before click, so it never takes this path.
	dock.addEventListener('pointerenter', function (e) {
		if (e.pointerType !== 'mouse') {
			return;
		}
		ip_dock_hover = true;
		ip_contact_dock_cancel_demo();
		ip_contact_dock_clear_fold();
		ip_contact_dock_reveal();
	});
	dock.addEventListener('pointerleave', function (e) {
		if (e.pointerType !== 'mouse') {
			return;
		}
		ip_dock_hover = false;
		ip_contact_dock_schedule_fold();
	});
	// A slow tap shouldn't lose the strip under the finger. Click (open or
	// close) runs after pointerup and clears this if it needs to.
	dock.addEventListener('pointerdown', function () {
		ip_dock_keynav = false;
		ip_contact_dock_clear_fold();
	});
	dock.addEventListener('pointerup', function () {
		ip_contact_dock_schedule_fold();
	});
	dock.addEventListener('pointercancel', function () {
		ip_contact_dock_schedule_fold();
	});
	dock.addEventListener('focusout', function () {
		setTimeout(function () {
			var actions = ip_one('.ip_contact_dock__actions', dock);
			if (ip_dock_keynav && actions && actions.contains(document.activeElement)) {
				return;
			}
			ip_contact_dock_schedule_fold();
		}, 0);
	});
	document.addEventListener('keydown', function (e) {
		if (e.key === 'Tab') {
			ip_dock_keynav = true;
		}
		if (e.key !== 'Escape') {
			return;
		}
		if (ip_one('.ip_modalbox.opened')) {
			return;
		}
		if (!dock.classList.contains('is-open')) {
			return;
		}
		ip_contact_dock_set_open(false);
	});
	if (!document.documentElement.classList.contains('ip-off-home')) {
		ip_contact_dock_set_open(false);
	}
}
