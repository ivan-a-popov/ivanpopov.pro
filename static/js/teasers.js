"use strict";

// -------------  TEASERS  -------------------
// Folding is pure CSS (.ip_fold, see "TEASERS" in style.css): a teaser is
// folded until it has .is-open. This only toggles that class and keeps ARIA,
// single-open (whyme) and scroll-back in sync. Nothing here measures layout.
function ip_teaser_set(teaser, open) {
	teaser.classList.toggle('is-open', open);
	teaser.setAttribute('aria-expanded', open ? 'true' : 'false');
}
function ip_teaser_scroll_to_title(teaser) {
	var section = teaser.closest('.ip_section');
	var title = teaser.querySelector('.ip_title');
	if (!section || !title) {
		return;
	}
	var sRect = section.getBoundingClientRect();
	var tRect = title.getBoundingClientRect();
	if (tRect.top >= sRect.top) {
		return;
	}
	var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	section.scrollTo({
		top: Math.max(0, section.scrollTop + (tRect.top - sRect.top)),
		behavior: reduce ? 'auto' : 'smooth'
	});
}
function ip_teasers() {
	ip_all('.ip_teaser').forEach(function (teaser) {
		teaser.setAttribute('role', 'article');
		teaser.setAttribute('tabindex', '0');
		teaser.setAttribute('aria-expanded', 'false');
		teaser.addEventListener('click', function (e) {
			if (e.target.closest('a')) {
				return;
			}
			var sel = window.getSelection && window.getSelection();
			if (sel && String(sel)) {
				return;
			}
			var willOpen = !teaser.classList.contains('is-open');
			if (willOpen) {
				var whyme = teaser.closest('#whyme');
				if (whyme) {
					ip_all('.ip_teaser.is-open', whyme).forEach(function (other) {
						ip_teaser_set(other, false);
					});
				}
			}
			ip_teaser_set(teaser, willOpen);
			if (willOpen) {
				ip_contact_dock_cancel_demo();
			} else {
				ip_teaser_scroll_to_title(teaser);
				ip_contact_dock_schedule_demo();
			}
		});
		teaser.addEventListener('keydown', function (e) {
			// Links inside keep their own Enter / Space.
			if (e.target !== teaser || (e.key !== 'Enter' && e.key !== ' ')) {
				return;
			}
			e.preventDefault();
			teaser.click();
		});
	});
}
// Entering about / whyme: start with every teaser folded.
function ip_close_teasers(href) {
	var section = (href === '#about' || href === '#whyme') ? ip_section_from_href(href) : null;
	if (!section) {
		return;
	}
	ip_all('.ip_teaser.is-open', section).forEach(function (teaser) {
		ip_teaser_set(teaser, false);
	});
}
