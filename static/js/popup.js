"use strict";

// -------------  SERVICE / PARTNER / QR / PRICE POPUP  -------------------
function ip_service_popup() {
	var modalBox = ip_one('.ip_modalbox');
	if (!modalBox) {
		return;
	}
	var buttons = ip_all('.ip_service .ip_full_link, .ip_partners .ip_full_link, .ip_qr_open, .ip_price_open');
	var descWrap = modalBox.querySelector('.description_wrap');
	var serviceCards = ip_all('.ip_service .service-card');
	var boxInner = modalBox.querySelector('.box_inner');
	var popupFocusTimer = null;
	var homePinTimer = null;
	function isHomePopup() {
		return modalBox.classList.contains('ip_modalbox--qr') || modalBox.classList.contains('ip_modalbox--price');
	}
	function unpinHomePopup() {
		['--ip-pin-top', '--ip-pin-left', '--ip-pin-min-w', '--ip-pin-min-h'].forEach(function (prop) {
			modalBox.style.removeProperty(prop);
		});
	}
	function pinHomePopup() {
		if (!isHomePopup()) {
			unpinHomePopup();
			return;
		}
		var copy = ip_one('#home .ip_home_copy');
		if (!copy) {
			unpinHomePopup();
			return;
		}
		var rect = copy.getBoundingClientRect();
		if (rect.width < 1 || rect.height < 1) {
			unpinHomePopup();
			return;
		}
		var cx = rect.left + rect.width / 2;
		var cy = rect.top + rect.height / 2;
		var footer = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ip-footer-height')) || 0;
		var maxBottom = window.innerHeight - footer - 8;
		var box = boxInner ? boxInner.getBoundingClientRect() : null;
		var halfW = box && box.width > 1 ? box.width / 2 : Math.max(rect.width, 360) / 2;
		var halfH = box && box.height > 1 ? box.height / 2 : Math.max(rect.height, 280) / 2;
		if (cy - halfH < 8) {
			cy = 8 + halfH;
		}
		if (cy + halfH > maxBottom) {
			cy = Math.max(8 + halfH, maxBottom - halfH);
		}
		if (cx - halfW < 8) {
			cx = 8 + halfW;
		}
		if (cx + halfW > window.innerWidth - 8) {
			cx = Math.max(8 + halfW, window.innerWidth - 8 - halfW);
		}
		modalBox.style.setProperty('--ip-pin-top', Math.round(cy) + 'px');
		modalBox.style.setProperty('--ip-pin-left', Math.round(cx) + 'px');
		modalBox.style.setProperty('--ip-pin-min-w', Math.round(rect.width) + 'px');
		modalBox.style.setProperty('--ip-pin-min-h', Math.round(rect.height) + 'px');
	}
	if (descWrap && !descWrap.hasAttribute('tabindex')) {
		descWrap.setAttribute('tabindex', '-1');
	}
	function setChromeInert(on) {
		var keepDock = on && modalBox.classList.contains('ip_modalbox--price');
		['.ip_header', '.ip_mainpart', '.ip_footer', '.ip_contact_dock'].forEach(function (sel) {
			var el = ip_one(sel);
			if (!el) {
				return;
			}
			if (keepDock && sel === '.ip_contact_dock') {
				el.removeAttribute('inert');
				return;
			}
			if (on) {
				el.setAttribute('inert', '');
			} else {
				el.removeAttribute('inert');
			}
		});
	}
	function dockTabbables() {
		if (!modalBox.classList.contains('ip_modalbox--price')) {
			return [];
		}
		var dock = ip_contact_dock_el();
		if (!dock) {
			return [];
		}
		if (dock.classList.contains('is-summon') && !dock.classList.contains('is-summon-in')) {
			return [];
		}
		return ip_all('a[href], button:not([disabled])', dock).filter(function (el) {
			if (el.closest('[inert]')) {
				return false;
			}
			var hidden = el.closest('[aria-hidden="true"]');
			if (hidden && dock.contains(hidden)) {
				return false;
			}
			var style = getComputedStyle(el);
			return style.visibility !== 'hidden' && style.display !== 'none';
		});
	}
	function popupTabbables() {
		var root = boxInner || modalBox;
		return ip_all('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', root).filter(function (el) {
			if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') {
				return false;
			}
			var style = getComputedStyle(el);
			return style.visibility !== 'hidden' && style.display !== 'none';
		});
	}
	function setLightCursor(on) {
		document.body.classList.toggle('ip_light_cursor', !!on);
	}
	function clearPopupFocusTimer() {
		if (popupFocusTimer) {
			clearTimeout(popupFocusTimer);
			popupFocusTimer = null;
		}
	}
	function focusPopup() {
		if (!descWrap || !modalBox.classList.contains('opened')) {
			return;
		}
		if (boxInner && getComputedStyle(boxInner).visibility === 'hidden') {
			return;
		}
		var focused = document.activeElement;
		if (focused && focused !== descWrap) {
			if (focused.closest && focused.closest('.ip_section')) {
				focused.blur();
			} else if (ip_modal_return_focus && focused === ip_modal_return_focus) {
				focused.blur();
			}
		}
		descWrap.focus({ preventScroll: true });
	}
	function schedulePopupFocus() {
		clearPopupFocusTimer();
		if (!boxInner) {
			focusPopup();
			return;
		}
		var settled = false;
		function run() {
			if (settled || !modalBox.classList.contains('opened')) {
				return;
			}
			settled = true;
			clearPopupFocusTimer();
			boxInner.removeEventListener('transitionend', onEnd);
			focusPopup();
		}
		function onEnd(e) {
			if (e.target !== boxInner) {
				return;
			}
			if (e.propertyName === 'visibility') {
				run();
			}
		}
		function poll() {
			if (settled || !modalBox.classList.contains('opened')) {
				return;
			}
			if (getComputedStyle(boxInner).visibility === 'visible') {
				run();
				return;
			}
			popupFocusTimer = setTimeout(poll, 40);
		}
		boxInner.addEventListener('transitionend', onEnd);
		poll();
		popupFocusTimer = setTimeout(run, 500);
	}
	function closePopupModal() {
		clearPopupFocusTimer();
		ip_section_focus_token++;
		var wasPrice = modalBox.classList.contains('ip_modalbox--price');
		unpinHomePopup();
		modalBox.classList.remove('opened', 'ip_modalbox--partner', 'ip_modalbox--qr', 'ip_modalbox--price');
		if (wasPrice) {
			ip_contact_dock_dismiss_price();
		}
		modalBox.removeAttribute('role');
		modalBox.removeAttribute('aria-modal');
		modalBox.removeAttribute('aria-labelledby');
		modalBox.removeAttribute('aria-label');
		modalBox.setAttribute('aria-hidden', 'true');
		setChromeInert(false);
		setLightCursor(false);
		if (descWrap) {
			descWrap.innerHTML = '';
		}
		var restore = ip_modal_return_focus;
		ip_modal_return_focus = null;
		setTimeout(function () {
			if (restore && document.contains(restore)) {
				restore.focus();
			} else {
				ip_focus_section(ip_active_section());
			}
			// After this keydown, so Escape that closed the popup does not
			// also fold the strip it just opened. On #home the dock only
			// stands in for the price list, so fold it with the popup.
			if (document.documentElement.classList.contains('ip-off-home')) {
				ip_contact_dock_schedule_demo();
			} else {
				ip_contact_dock_set_open(false);
			}
		}, 0);
	}
	serviceCards.forEach(function (card) {
		card.addEventListener('mouseenter', function () {
			setLightCursor(true);
		});
		card.addEventListener('mouseleave', function () {
			if (!modalBox.classList.contains('opened')) {
				setLightCursor(false);
			}
		});
	});
	buttons.forEach(function (button) {
		button.addEventListener('click', function (e) {
			var href = button.getAttribute('href') || '';
			var qr = button.classList.contains('ip_qr_open');
			var price = button.classList.contains('ip_price_open');
			var home = qr || price;
			if (!home && href && href !== '#' && href.charAt(0) !== '#') {
				return;
			}
			e.preventDefault();
			var partner = !home && button.closest('.partner-card');
			var parent = partner || (!home && button.closest('.service-card'));
			if (!home && !parent) { return; }
			var detailsEl = qr
				? ip_one('.qr_hidden_details')
				: price
					? ip_one('.price_hidden_details')
					: parent.querySelector(partner ? '.partner_hidden_details' : '.service_hidden_details');
			var content = detailsEl ? detailsEl.innerHTML : '';
			ip_modal_return_focus = button;
			ip_section_focus_token++;
			modalBox.classList.toggle('ip_modalbox--partner', !!partner);
			modalBox.classList.toggle('ip_modalbox--qr', qr);
			modalBox.classList.toggle('ip_modalbox--price', price);
			if (home && button.closest('.ip_home_social')) {
				pinHomePopup();
			} else {
				unpinHomePopup();
			}
			ip_contact_dock_cancel_demo();
			modalBox.classList.add('opened');
			modalBox.setAttribute('role', 'dialog');
			modalBox.setAttribute('aria-modal', 'true');
			modalBox.removeAttribute('aria-hidden');
			setChromeInert(true);
			setLightCursor(true);
			if (descWrap) {
				descWrap.innerHTML = content;
			}
			var infos = modalBox.querySelector('.service_popup_informations');
			if (infos) {
				var closeHtml = '<div class="service-popup__close"><a href="#" aria-label="Закрыть"><i class="icon-cancel"></i></a></div>';
				if (qr) {
					infos.insertAdjacentHTML('afterbegin', '<div class="qr-popup"><div class="qr-popup__title"><h3>vCard</h3></div>' + closeHtml + '</div>');
				} else if (price) {
					infos.insertAdjacentHTML('afterbegin', '<div class="price-popup">' + closeHtml + '</div>');
					modalBox.removeAttribute('aria-labelledby');
					modalBox.setAttribute('aria-label', 'Прейскурант');
				} else if (partner) {
					var logoEl = parent.querySelector('.partner-card__logo');
					var popupLogo = parent.getAttribute('data-partner-popup-logo') || '';
					var logoSrc = popupLogo || (logoEl ? (logoEl.getAttribute('src') || '') : '');
					var logoClass = 'partner-popup__logo' + (popupLogo ? ' partner-popup__logo--mark' : '');
					var title = parent.getAttribute('data-partner-title') || '';
					infos.insertAdjacentHTML('afterbegin', '<div class="partner-popup"><img class="' + logoClass + '" src="' + logoSrc + '" alt="" /><div class="partner-popup__title"><h3>' + title + '</h3></div>' + closeHtml + '</div>');
				} else {
					var popupImg = parent.querySelector('.popup_service_image');
					var elImage = (popupImg && (popupImg.getAttribute('data-popup-img') || popupImg.getAttribute('src'))) || '';
					var titleEl = parent.querySelector('.title');
					var title = titleEl ? titleEl.innerHTML : '';
					infos.insertAdjacentHTML('afterbegin', '<div class="service-popup"><img class="service-popup__image" src="' + elImage + '" alt="" width="640" height="320" /><div class="service-popup__title"><h3>' + title + '</h3></div>' + closeHtml + '</div>');
				}
				var heading = price ? null : infos.querySelector('h3');
				if (heading) {
					heading.id = 'ip-modal-title';
					modalBox.setAttribute('aria-labelledby', 'ip-modal-title');
				}
			}
			if (home) {
				pinHomePopup();
				requestAnimationFrame(pinHomePopup);
			}
			if (price) {
				ip_contact_dock_summon_price();
			}
			schedulePopupFocus();
		});
	});
	modalBox.addEventListener('click', function (e) {
		var closeLink = e.target.closest('.service-popup__close a');
		if (closeLink) {
			e.preventDefault();
			closePopupModal();
		}
	});
	document.addEventListener('keydown', function (e) {
		if (e.key !== 'Tab' || !modalBox.classList.contains('opened')) {
			return;
		}
		var list = popupTabbables().concat(dockTabbables());
		if (!list.length) {
			e.preventDefault();
			if (descWrap) {
				descWrap.focus({ preventScroll: true });
			}
			return;
		}
		var first = list[0];
		var last = list[list.length - 1];
		var active = document.activeElement;
		var dock = ip_contact_dock_el();
		var inside = modalBox.contains(active) || (dock && modalBox.classList.contains('ip_modalbox--price') && dock.contains(active));
		if (e.shiftKey) {
			if (!inside || active === first || active === descWrap) {
				e.preventDefault();
				last.focus();
			}
		} else if (!inside || active === last) {
			e.preventDefault();
			first.focus();
		}
	});
	window.addEventListener('resize', function () {
		if (!modalBox.classList.contains('opened') || !isHomePopup()) {
			return;
		}
		clearTimeout(homePinTimer);
		homePinTimer = setTimeout(pinHomePopup, 100);
	});
}
