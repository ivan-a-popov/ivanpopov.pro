"use strict";

function ip_href_from_location() {
	var hash = location.hash;
	if (!hash || hash === '#') {
		return '#home';
	}
	var el = ip_section_from_href(hash);
	return el ? ('#' + el.id) : '#home';
}
function ip_apply_landing_section() {
	var href = ip_href_from_location();
	if (href !== '#home') {
		ip_goto(href, { instant: true, updateHash: false });
	}
	document.documentElement.removeAttribute('data-ip-section');
}
function ip_sync_location(href) {
	var next = (href === '#home')
		? (location.pathname + location.search || '/')
		: href;
	var here = location.pathname + location.search + location.hash;
	var want = (href === '#home')
		? (location.pathname + location.search)
		: (location.pathname + location.search + href);
	if (here === want) {
		return;
	}
	if (history.pushState) {
		history.pushState(null, '', next);
		return;
	}
	if (location.hash !== href) {
		location.hash = href;
	}
}
function ip_history_navigation() {
	function apply() {
		ip_goto(ip_href_from_location(), { updateHash: false });
	}
	window.addEventListener('popstate', apply);
	window.addEventListener('hashchange', apply);
}

// -------------   PAGE TRANSITION    ------------------
function ip_goto(href, opts) {
	opts = opts || {};
	if (!href) {
		return false;
	}
	var target = ip_section_from_href(href);
	if (!target) {
		return false;
	}
	href = '#' + target.id;
	var sections = ip_all('.ip_section');
	var allLi = ip_all('.transition_link li');
	var wrapper = ip_one('.ip_all_wrap');
	if (!wrapper) {
		return false;
	}
	var enterFwd = wrapper.getAttribute('data-enter');
	var exitFwd = wrapper.getAttribute('data-exit');
	var enterBack = wrapper.getAttribute('data-enter-back') || 'rollInBack';
	var exitBack = wrapper.getAttribute('data-exit-back') || 'rollOutBack';
	var order = ip_nav_section_order(IP_NAV_LINKS_HEADER);
	var currentIndex = order.indexOf(ip_current_section_href());
	var targetIndex = order.indexOf(href);
	var backward = currentIndex >= 0 && targetIndex >= 0 && targetIndex < currentIndex;
	var enter = backward ? enterFwd : enterBack;
	var exit = backward ? exitFwd : exitBack;
	var allAnim = [enterFwd, exitFwd, enterBack, exitBack].filter(Boolean).join(' ');
	// Every element (header link, decorative swipe dot) pointing to this section.
	var parents = ip_all('.transition_link a[href="' + href + '"], .transition_link li[data-href="' + href + '"]').map(function (el) {
		return el.closest('li');
	}).filter(Boolean);
	if (parents.some(function (li) { return li.classList.contains('active'); })) {
		return false;
	}
	var current = ip_active_section();
	allLi.forEach(function (li) { li.classList.remove('active'); });
	sections.forEach(function (s) {
		s.classList.remove('animated');
		ip_remove_classes(s, allAnim);
	});
	// Only the section being left animates out; the rest are already hidden.
	// Deep-link landings skip enter/exit so the hashed section is already there.
	if (!opts.instant && current && current !== target) {
		current.classList.add('animated');
		ip_add_classes(current, exit);
	}
	parents.forEach(function (li) { li.classList.add('active'); });
	if (!opts.instant) {
		target.classList.add('animated');
		ip_add_classes(target, enter);
	}
	sections.forEach(function (s) {
		s.classList.add('hidden');
		s.classList.remove('active');
	});
	target.classList.remove('hidden');
	target.classList.add('active');
	target.scrollTop = 0;
	ip_contact_dock_on_section(href);
	if (opts.updateHash !== false) {
		ip_sync_location(href);
	}
	ip_close_teasers(href);
	// Defer so focus wins over the menu link that initiated navigation.
	var focusToken = ++ip_section_focus_token;
	setTimeout(function () {
		if (focusToken !== ip_section_focus_token) {
			return;
		}
		if (ip_one('.ip_modalbox.opened')) {
			return;
		}
		if (target.classList.contains('active')) {
			ip_focus_section(target);
		}
	}, 0);
	return true;
}
function ip_focus_section(section) {
	if (!section) {
		return null;
	}
	if (!section.hasAttribute('tabindex')) {
		section.setAttribute('tabindex', '-1');
	}
	section.focus({ preventScroll: true });
	return section;
}
function ip_active_section() {
	return ip_one('.ip_section.active:not(.hidden)')
		|| ip_one('.ip_section.animated:not(.hidden)');
}
function ip_init_section_focus() {
	ip_all('.ip_section').forEach(function (section) {
		if (!section.hasAttribute('tabindex')) {
			section.setAttribute('tabindex', '-1');
		}
	});
	// Don't focus() on first load. focus() flushes the whole desktop
	// two-column tree (author photo + menu) and is the remaining
	// Forced-reflow source after teasers were deferred.
}
// Shared by swipe + keyboard section navigation.
var IP_NAV_LINKS_HEADER = '.ip_header .menu .transition_link a';
var IP_NAV_LINKS_SWIPE = '.ip_swipe_nav .transition_link li';
function ip_nav_section_order(linkSelector) {
	return ip_all(linkSelector).map(function (el) {
		return el.getAttribute('href') || el.getAttribute('data-href');
	});
}
function ip_current_section_href(opts) {
	opts = opts || {};
	var active = ip_one(opts.activeLink || '.transition_link li.active a');
	if (active) {
		return active.getAttribute('href') || active.getAttribute('data-href');
	}
	var visible = ip_all('.ip_section.active').filter(function (s) {
		return !s.classList.contains('hidden');
	});
	if (!visible.length && opts.fallbackAnimated) {
		visible = ip_all('.ip_section.animated').filter(function (s) {
			return !s.classList.contains('hidden');
		});
	}
	var last = visible[visible.length - 1];
	return last ? ('#' + last.id) : null;
}
function ip_navigate_section(step, linkSelector, hrefOpts) {
	var order = ip_nav_section_order(linkSelector);
	if (!order.length) {
		return false;
	}
	var index = order.indexOf(ip_current_section_href(hrefOpts));
	if (index < 0) {
		index = 0;
	}
	var nextIndex = index + step;
	if (nextIndex < 0 || nextIndex >= order.length) {
		return false;
	}
	ip_goto(order[nextIndex]);
	return true;
}
function ip_page_transition() {
	ip_all('.transition_link a').forEach(function (link) {
		link.addEventListener('click', function (e) {
			e.preventDefault();
			var href = link.getAttribute('href');
			ip_goto(href);
		});
	});
}

// -----------   SWIPE NAVIGATION (MOBILE)   -----------
function ip_is_touch_device() {
	return window.matchMedia('(hover: none), (pointer: coarse)').matches;
}
function ip_mark_touch_device() {
	var wrap = ip_one('.ip_all_wrap');
	if (wrap && ip_is_touch_device()) {
		wrap.classList.add('has-touch');
	}
}
// Build the bottom dots indicator (mobile only, hidden by CSS on desktop)
function ip_build_swipe_nav() {
	if (ip_one('.ip_swipe_nav')) {
		return;
	}
	var links = ip_all('.ip_header .menu .transition_link a');
	if (!links.length) {
		return;
	}
	var hasActiveSection = !!ip_one('.ip_section.active');
	var dots = '';
	links.forEach(function (a, i) {
		var href = a.getAttribute('href');
		var targetEl = href ? ip_section_from_href(href) : null;
		var active = (targetEl && targetEl.classList.contains('active')) || (i === 0 && !hasActiveSection);
		// Dots are decorative position indicators, not touch targets: no anchor.
		dots += '<li class="' + (active ? 'active' : '') + '" data-href="' + href + '"><span class="dot"></span></li>';
	});
	var html = '<div class="ip_swipe_nav" aria-hidden="true">'
		+ '<ul class="transition_link">' + dots + '</ul>'
		+ '</div>'
	// Park the dots in the content column so they stay centered on its
	// bottom edge: full width on phones, the right column from 640px.
	var host = ip_one('.ip_mainpart .main_content') || ip_one('.ip_all_wrap');
	if (host) {
		host.insertAdjacentHTML('beforeend', html);
	}
}
function ip_swipe_navigation() {
	var mainpart = ip_one('.ip_mainpart');
	var wrap = ip_one('.ip_all_wrap');
	if (!mainpart) {
		return;
	}
	var startX = 0, startY = 0, startTime = 0, tracking = false;
	var swipeHrefOpts = {
		activeLink: '.ip_swipe_nav .transition_link li.active',
		fallbackAnimated: true
	};
	mainpart.addEventListener('touchstart', function (e) {
		if (!wrap || !wrap.classList.contains('has-touch')) {
			tracking = false;
			return;
		}
		var modal = ip_one('.ip_modalbox');
		if (e.touches.length !== 1 || (modal && modal.classList.contains('opened'))) {
			tracking = false;
			return;
		}
		var t = e.touches[0];
		startX = t.clientX;
		startY = t.clientY;
		startTime = Date.now();
		tracking = true;
	}, { passive: true });
	mainpart.addEventListener('touchend', function (e) {
		if (!tracking) {
			return;
		}
		tracking = false;
		var t = e.changedTouches[0];
		var dx = t.clientX - startX;
		var dy = t.clientY - startY;
		if (Date.now() - startTime > 900) { return; }
		if (Math.abs(dx) < 60) { return; }
		if (Math.abs(dx) < Math.abs(dy) * 1.4) { return; }
		ip_navigate_section(dx < 0 ? 1 : -1, IP_NAV_LINKS_SWIPE, swipeHrefOpts);
	}, { passive: true });
}

// ------------   KEYBOARD NAVIGATION    ---------------
// Arrow Left/Right step through sections. Up/Down scroll the active section
// when focus is outside it (e.g. on a menu link). Space matches Enter:
// activate the focused control, and do not page-scroll the section.
// Escape closes the popup.
function ip_keyboard_navigation() {
	var modalBox = ip_one('.ip_modalbox');
	var headerHrefOpts = { activeLink: '.transition_link li.active a' };
	var sectionScrollStep = 48;

	function closeModal() {
		if (!modalBox || !modalBox.classList.contains('opened')) {
			return false;
		}
		// Reuse the existing close handler so cursor state is reset.
		var close = modalBox.querySelector('.service-popup__close a');
		if (close) {
			close.click();
		}
		return true;
	}

	function isTypingTarget(el) {
		if (!el) {
			return false;
		}
		var tag = (el.tagName || '').toLowerCase();
		return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
	}

	// Real buttons (and similar inputs) already fire click on Space, same as Enter.
	function spaceActivatesNatively(el) {
		if (!el || !el.tagName) {
			return false;
		}
		var tag = el.tagName.toLowerCase();
		if (tag === 'button' || tag === 'summary') {
			return true;
		}
		if (tag !== 'input') {
			return false;
		}
		var type = (el.type || '').toLowerCase();
		return type === 'button' || type === 'submit' || type === 'reset'
			|| type === 'checkbox' || type === 'radio' || type === 'file'
			|| type === 'image' || type === 'color' || type === 'range';
	}

	document.addEventListener('keydown', function (e) {
		var key = e.key;
		if (key === 'Escape') {
			if (closeModal()) {
				e.preventDefault();
			}
			return;
		}
		// Leave typing and modified shortcuts (Ctrl/Cmd/Alt) untouched.
		if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) {
			return;
		}
		// Teasers already map Space to Enter. Other focused links should too,
		// and a focused section must not jump a page (Enter does not scroll it).
		if (key === ' ' || key === 'Spacebar') {
			if (spaceActivatesNatively(e.target) || e.defaultPrevented) {
				return;
			}
			var link = e.target.closest && e.target.closest('a[href]');
			var modalOpen = modalBox && modalBox.classList.contains('opened');
			if (!link && modalOpen) {
				return;
			}
			e.preventDefault();
			if (link && !e.repeat) {
				link.click();
			}
			return;
		}
		// Section navigation is suspended while a popup is open.
		if (modalBox && modalBox.classList.contains('opened')) {
			return;
		}
		if (key === 'ArrowRight') {
			if (ip_navigate_section(1, IP_NAV_LINKS_HEADER, headerHrefOpts)) { e.preventDefault(); }
		} else if (key === 'ArrowLeft') {
			if (ip_navigate_section(-1, IP_NAV_LINKS_HEADER, headerHrefOpts)) { e.preventDefault(); }
		} else if (key === 'ArrowDown' || key === 'ArrowUp') {
			var active = ip_active_section();
			if (!active) {
				return;
			}
			var focused = document.activeElement;
			// Nested focus inside a scrollable child: let the browser handle it.
			if (focused !== active && active.contains(focused)) {
				var scrollParent = focused;
				while (scrollParent && scrollParent !== active) {
					if (scrollParent.scrollHeight > scrollParent.clientHeight) {
						var overflowY = getComputedStyle(scrollParent).overflowY;
						if (overflowY === 'auto' || overflowY === 'scroll') {
							return;
						}
					}
					scrollParent = scrollParent.parentElement;
				}
			}
			active.scrollBy({ top: key === 'ArrowDown' ? sectionScrollStep : -sectionScrollStep });
			ip_focus_section(active);
			e.preventDefault();
		}
	});
}
