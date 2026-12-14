"use strict";

ip_ready(function () {
	ip_mark_touch_device();
	ip_apply_landing_section();
	ip_init_section_focus();
	// Dots are display:none on desktop; inserting them still dirties layout
	// before the headline/focus reads (Forced reflow on 1350px Lighthouse).
	if (ip_one('.ip_all_wrap.has-touch')) {
		ip_build_swipe_nav();
	}
	ip_page_transition();
	ip_history_navigation();
	ip_swipe_navigation();
	ip_keyboard_navigation();
	ip_service_popup();
	ip_contact_dock_bind();
	ip_cursor();
	ip_animated_headline();
	ip_teasers();
});
