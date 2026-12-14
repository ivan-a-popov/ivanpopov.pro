"use strict";

// ---------------   ANIMATED HEADLINE   ---------------
function ip_mark_headline_word(word, on) {
	word.classList.toggle('is-visible', on);
	word.classList.toggle('is-hidden', !on);
	if (on) {
		word.removeAttribute('aria-hidden');
		return;
	}
	word.setAttribute('aria-hidden', 'true');
}
function ip_animated_headline() {
	var startDelay = 3500;           // hold the first phrase, then start
	var revealDuration = 850;        // type / erase width animation duration
	var revealAnimationDelay = 1100;  // hold while phrase is fully shown (+ tagline shimmer)
	var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	ip_all('.ip_headline').forEach(function (headline) {
		var wrapper = headline.querySelector('.ip_headline_words');
		if (!wrapper) { return; }
		var words = [...wrapper.querySelectorAll('b')];
		if (words.length < 2) { return; }
		var visible = wrapper.querySelector('.is-visible') || words[0];
		words.forEach(function (w) {
			ip_mark_headline_word(w, w === visible);
		});
		function takeNext(word) {
			var i = words.indexOf(word);
			return words[(i + 1) % words.length];
		}
		function switchWord(oldWord, newWord) {
			ip_mark_headline_word(oldWord, false);
			ip_mark_headline_word(newWord, true);
		}
		window.setTimeout(function () {
			if (reduce) {
				wrapper.style.width = 'auto';
				var idx = words.indexOf(visible);
				window.setInterval(function () {
					var cur = words[idx];
					idx = (idx + 1) % words.length;
					switchWord(cur, words[idx]);
				}, startDelay + revealAnimationDelay + revealDuration);
				return;
			}
			function animateWidth(px, done, timingFn) {
				wrapper.style.transition = 'width ' + revealDuration + 'ms ' + (timingFn || 'ease');
				void wrapper.offsetWidth;
				wrapper.style.width = px + 'px';
				var finished = false;
				function onEnd(e) {
					if (e && e.propertyName && e.propertyName !== 'width') { return; }
					if (finished) { return; }
					finished = true;
					wrapper.removeEventListener('transitionend', onEnd);
					done();
				}
				wrapper.addEventListener('transitionend', onEnd);
				window.setTimeout(onEnd, revealDuration + 80);
			}
			function hideWord(word) {
				var nextWord = takeNext(word);
				animateWidth(2, function () {
					switchWord(word, nextWord);
					showWord(nextWord);
				});
			}
			var tagline = headline.parentElement
				? headline.parentElement.querySelector('.ip_headline_tagline')
				: null;
			function triggerTaglineShimmer() {
				if (!tagline) { return; }
				tagline.classList.remove('is-shimmer');
				void tagline.offsetWidth;
				tagline.classList.add('is-shimmer');
			}
			function showWord(word) {
				animateWidth(word.offsetWidth + 10, function () {
					triggerTaglineShimmer();
					window.setTimeout(function () { hideWord(word); }, revealAnimationDelay);
				}, 'linear');
			}
			wrapper.style.width = (visible.offsetWidth + 10) + 'px';
			hideWord(visible);
		}, startDelay);
	});
}
