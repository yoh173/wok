/* 整屏翻页（PPT 式）：电脑端滚轮 / 方向键 / 翻页键 / 触摸滑动一次翻一屏，右侧页码圆点。
   手机或矮屏幕不开启，保持普通滚动。 */
(function () {
  'use strict';
  var root = document.documentElement;
  var track = document.getElementById('fpTrack');
  var dotsBox = document.getElementById('fpDots');
  if (!track || !dotsBox) return;
  var mq = window.matchMedia('(min-width: 861px) and (min-height: 600px)');
  var slides = [].slice.call(track.querySelectorAll('main > section, .foot'));
  var nav = document.getElementById('nav');
  var links = [].slice.call(document.querySelectorAll('.nav-links a'));
  var modal = document.getElementById('modal'), lb = document.getElementById('lightbox');
  var on = false, cur = 0, busy = false, lastWheel = 0, busyTimer = 0, wAcc = 0, wLast = 0, wLock = false;
  var NAV_ALIAS = { shots: 'media', steam: '', };
  var DUR = 1000;

  function label(s) {
    if (s.classList.contains('foot')) return '';
    var a = document.querySelector('.nav-links a[href="#' + s.id + '"]');
    if (a) return a.textContent.trim();
    if (s.id === 'shots') return (s.querySelector('.h3') || {}).textContent || '';
    if (s.id === 'steam') return 'Steam';
    return '';
  }
  // 页脚不单独占一个圆点（翻到底时和最后一屏一起露出）
  var pages = slides.filter(function (s) { return !s.classList.contains('foot'); });
  pages.forEach(function (s, i) {
    var b = document.createElement('button');
    b.setAttribute('aria-label', s.id);
    b.addEventListener('click', function () { go(slides.indexOf(s)); });
    dotsBox.appendChild(b);
  });
  var dots = [].slice.call(dotsBox.children);
  function refreshLabels() { pages.forEach(function (s, i) { dots[i].setAttribute('data-label', label(s)); }); }

  function maxOffset() { return Math.max(0, track.offsetHeight - window.innerHeight); }
  function offsetOf(i) { return Math.min(slides[i].offsetTop, maxOffset()); }

  // 内容放不下一屏时整体缩小（不出现屏内滚动）
  function fit() {
    slides.forEach(function (s) {
      if (!s.classList.contains('sec')) return;
      var kids = [].slice.call(s.children).filter(function (c) { return getComputedStyle(c).position !== 'absolute'; });
      if (!kids.length) return;
      kids.forEach(function (k) { k.style.zoom = ''; });
      if (!on) return;
      var cs = getComputedStyle(s);
      var avail = s.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      var first = kids[0], last = kids[kids.length - 1];
      var h = last.offsetTop + last.offsetHeight + parseFloat(getComputedStyle(last).marginBottom) - first.offsetTop + parseFloat(getComputedStyle(first).marginTop);
      if (h > avail) { var z = Math.max(.6, avail / h); kids.forEach(function (k) { k.style.zoom = z.toFixed(3); }); }
    });
  }

  function mark(i) {
    var s = slides[i];
    var pi = pages.indexOf(s); if (pi < 0) pi = pages.length - 1;
    dots.forEach(function (d, k) { d.classList.toggle('on', k === pi); });
    var id = s.id in NAV_ALIAS ? NAV_ALIAS[s.id] : s.id;
    links.forEach(function (a) { a.classList.toggle('on', !!id && a.getAttribute('href') === '#' + id); });
    nav.classList.toggle('solid', i > 0);
    // 每翻到一屏，重新播放该屏的进场动画
    slides.forEach(function (x, k) {
      var near = k === i || (k === i - 1 && x.offsetTop + x.offsetHeight > offsetOf(i)); // 最后一屏与页脚同时可见
      x.classList.toggle("fp-on", near);
      [].forEach.call(x.querySelectorAll('.reveal'), function (r) { r.classList.toggle('in', near); });
    });
  }

  function go(i, instant) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    // 页脚只是最后一屏的延伸：已经到底时不再算一页
    if (i === slides.length - 1 && offsetOf(i) === offsetOf(i - 1)) i = i - 1;
    cur = i;
    track.classList.toggle('instant', !!instant);
    track.style.transform = 'translate3d(0,' + (-offsetOf(i)) + 'px,0)';
    if (instant) { void track.offsetHeight; track.classList.remove('instant'); }
    refreshLabels(); mark(i);
    if (location.hash !== '#' + slides[i].id && slides[i].id) history.replaceState(null, '', i ? '#' + slides[i].id : location.pathname + location.search);
    busy = !instant; clearTimeout(busyTimer);
    busyTimer = setTimeout(function () { busy = false; }, DUR);
  }
  function step(d) { if (!busy) go(cur + d); }
  function blocked() { return (modal && !modal.hidden) || (lb && !lb.hidden); }

  window.addEventListener('wheel', function (e) {
    if (!on) return;
    if (blocked()) return;
    // 横向滑动交给截图画廊
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    // 累计位移判断：鼠标滚轮一格就翻；触控板慢慢滑也能累计到阈值。
    // 翻页后进入锁定，惯性滚动（位移逐渐变小）不再触发；停顿一下或重新用力滑才解锁。
    var now = Date.now(), gap = now - lastWheel; lastWheel = now;
    var dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * 800 : e.deltaY;
    var ab = Math.abs(dy);
    if (gap > 160) { wAcc = 0; wLock = false; }
    if (busy) { wLast = ab; return; }
    if (wLock) {
      if (ab > wLast * 1.6 && ab > 12) wLock = false; // 惯性中又滑了一次
      else { wLast = ab; return; }
    }
    wLast = ab;
    if (wAcc && (wAcc > 0) !== (dy > 0)) wAcc = 0;
    wAcc += dy;
    if (Math.abs(wAcc) >= 30) { step(wAcc > 0 ? 1 : -1); wAcc = 0; wLock = true; }
  }, { passive: false });

  window.addEventListener('keydown', function (e) {
    if (!on || blocked()) return;
    var t = e.target; if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
    var k = e.key;
    if (k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey)) { e.preventDefault(); step(1); }
    else if (k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey)) { e.preventDefault(); step(-1); }
    else if (k === 'Home') { e.preventDefault(); go(0); }
    else if (k === 'End') { e.preventDefault(); go(slides.length - 1); }
  });

  var ty = null;
  window.addEventListener('touchstart', function (e) { ty = on ? e.touches[0].clientY : null; }, { passive: true });
  window.addEventListener('touchmove', function (e) { if (on && !blocked()) e.preventDefault(); }, { passive: false });
  window.addEventListener('touchend', function (e) {
    if (ty === null || blocked()) return;
    var dy = ty - e.changedTouches[0].clientY; ty = null;
    if (Math.abs(dy) > 50) step(dy > 0 ? 1 : -1);
  });

  // 站内锚点（导航、回到顶部、首屏下滑提示）改成翻页
  document.addEventListener('click', function (e) {
    if (!on) return;
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var el = document.getElementById(a.getAttribute('href').slice(1));
    var i = slides.indexOf(el);
    if (i < 0) return;
    e.preventDefault(); go(i);
  });
  document.querySelectorAll('.lang button').forEach(function (b) {
    b.addEventListener('click', function () { setTimeout(function () { refreshLabels(); fit(); }, 0); });
  });
  document.querySelectorAll('#playTabs').forEach(function (t) { t.addEventListener('click', function () { setTimeout(fit, 0); }); });

  function apply() {
    var want = mq.matches;
    if (want !== on) {
      on = want;
      root.classList.toggle('fp', on);
      dotsBox.hidden = !on;
      if (on) {
        var h = location.hash && document.getElementById(location.hash.slice(1));
        var i = slides.indexOf(h);
        if (i < 0) { // 从当前滚动位置接上
          i = 0; slides.forEach(function (s, k) { if (s.offsetTop <= window.scrollY + window.innerHeight / 2) i = k; });
        }
        window.scrollTo(0, 0);
        fit(); go(i, true);
      } else {
        track.style.transform = '';
        fit();
        var y = slides[cur].offsetTop; window.scrollTo(0, y);
        slides.forEach(function (x) { [].forEach.call(x.querySelectorAll('.reveal'), function (r) { r.classList.add('in'); }); });
      }
    } else if (on) { fit(); go(cur, true); }
  }
  var rt = 0;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(apply, 120); });
  window.addEventListener('load', function () { if (on) { fit(); go(cur, true); } });
  apply();
})();
