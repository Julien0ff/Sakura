/*
 * Old browsers only (see src/lib/legacy-boot.ts): two layout features they lack and the site relies on.
 * - `gap` in flex containers (Chromium 84): margins on the children;
 * - `aspect-ratio` (Chromium 88): height from the width, read from --legacy-ratio (public/legacy.css).
 * Plain ES5, served as it is.
 */
(function () {
  'use strict';

  var probe = document.createElement('div');
  probe.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
  probe.appendChild(document.createElement('div'));
  probe.appendChild(document.createElement('div'));
  document.documentElement.appendChild(probe);
  var noGap = probe.scrollHeight !== 1;
  probe.remove();
  var noRatio = !CSS.supports('aspect-ratio', '1');

  var ratioed = [];

  /** Undoes our margins, to read the page's own. */
  function clear(el) {
    var set = el.__legacyGap;
    if (!set) return;
    for (var k in set) if (el.style[k] === set[k]) el.style[k] = '';
    el.__legacyGap = null;
  }

  function addMargin(el, side, gap) {
    var own = getComputedStyle(el)[side];
    // `ml-auto` & co. already push the element away.
    if (isAuto(el, side)) return;
    var value = (parseFloat(own) || 0) + gap + 'px';
    el.style[side] = value;
    el.__legacyGap = el.__legacyGap || {};
    el.__legacyGap[side] = el.style[side];
  }

  var AUTO = { marginLeft: /(^|[\s:])m[lx]?-auto(\s|$)/, marginTop: /(^|[\s:])m[ty]?-auto(\s|$)/, marginRight: /(^|[\s:])m[rx]?-auto(\s|$)/, marginBottom: /(^|[\s:])m[by]?-auto(\s|$)/ };
  function isAuto(el, side) {
    return AUTO[side].test(el.getAttribute('class') || '');
  }

  function fixGap(box) {
    var cs = getComputedStyle(box);
    var flex = cs.display === 'flex' || cs.display === 'inline-flex';
    if (!flex && !box.__legacyFlex) return;
    var kids = [];
    // Text next to an icon counts as an item too, even if it can't have margins.
    for (var i = 0; i < box.childNodes.length; i++) {
      var kid = box.childNodes[i];
      if (kid.nodeType === 3 && kid.data.trim()) kids.push(null);
      if (kid.nodeType !== 1) continue;
      clear(kid);
      if (!flex || !kid.style) continue;
      var k = getComputedStyle(kid);
      if (k.display !== 'none' && k.position !== 'absolute' && k.position !== 'fixed') kids.push(kid);
    }
    box.__legacyFlex = flex;
    if (!flex) return;
    var x = parseFloat(cs.columnGap) || 0;
    var y = parseFloat(cs.rowGap) || 0;
    if (!x && !y) return;
    var dir = cs.flexDirection;
    var column = dir.indexOf('column') === 0;
    var reverse = dir.indexOf('reverse') > 0;
    var wrap = cs.flexWrap !== 'nowrap';
    kids.forEach(function (kid, n) {
      var last = n === kids.length - 1;
      var main = column ? y : x;
      if (!kid) {
        // [text][icon]: the icon takes the margin.
        var next = kids[n + 1];
        if (next && main) addMargin(next, column ? (reverse ? 'marginBottom' : 'marginTop') : reverse ? 'marginRight' : 'marginLeft', main);
        return;
      }
      if (main && (wrap || !last)) addMargin(kid, column ? (reverse ? 'marginTop' : 'marginBottom') : reverse ? 'marginLeft' : 'marginRight', main);
      // Wrapped lines: the space goes under each line.
      if (wrap && !column && y && kids.length > 1) addMargin(kid, 'marginBottom', y);
    });
  }

  function fixRatio(el) {
    var ratio = parseFloat(getComputedStyle(el).getPropertyValue('--legacy-ratio'));
    if (!ratio) {
      if (el.__legacyRatio) {
        el.style[el.__legacyRatio] = '';
        el.__legacyRatio = null;
      }
      return;
    }
    var byHeight = /(^|\s)(\S+:)?h-(?!auto)/.test(el.getAttribute('class') || '') || (!!el.style.height && el.__legacyRatio !== 'height');
    var side = byHeight ? 'width' : 'height';
    var value = byHeight ? el.offsetHeight * ratio : el.offsetWidth / ratio;
    el.__legacyRatio = side;
    var css = Math.round(value * 100) / 100 + 'px';
    if (value && el.style[side] !== css) el.style[side] = css;
    if (ratioed.indexOf(el) < 0) {
      ratioed.push(el);
      sizes.observe(el);
    }
  }

  var sizes = new ResizeObserver(function (entries) {
    entries.forEach(function (e) {
      if (document.contains(e.target)) fixRatio(e.target);
      else {
        sizes.unobserve(e.target);
        ratioed.splice(ratioed.indexOf(e.target), 1);
      }
    });
  });

  var boxes = new Set();
  var frame = 0;
  function run() {
    frame = 0;
    var list = Array.from(boxes);
    boxes.clear();
    list.forEach(function (el) {
      if (!document.contains(el)) return;
      if (noGap) fixGap(el);
      if (noRatio) fixRatio(el);
    });
    // Our own style changes aren't news.
    observer.takeRecords();
  }
  function queue(el, deep) {
    if (!el || el.nodeType !== 1 || el.namespaceURI !== 'http://www.w3.org/1999/xhtml') return;
    boxes.add(el);
    if (deep) {
      var all = el.getElementsByTagName('*');
      for (var i = 0; i < all.length; i++) if (all[i].namespaceURI === el.namespaceURI) boxes.add(all[i]);
    }
    if (!frame) frame = requestAnimationFrame(run);
  }
  function everything() {
    queue(document.body, true);
  }

  var observer = new MutationObserver(function (records) {
    records.forEach(function (r) {
      if (r.type === 'childList') {
        queue(r.target, false);
        for (var i = 0; i < r.addedNodes.length; i++) queue(r.addedNodes[i], true);
      } else {
        // A class can hide the element, or change what it contains.
        queue(r.target, r.target !== document.body && r.target !== document.documentElement);
        queue(r.target.parentElement, false);
      }
    });
  });

  function start() {
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    everything();
    window.addEventListener('resize', everything);
    window.addEventListener('load', everything);
    var css = document.querySelector('link[href="/legacy.css"]');
    if (css) css.addEventListener('load', everything);
    // Mode TV restyles the whole page.
    new MutationObserver(everything).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
  document.addEventListener(
    'focusin',
    function (e) {
      var picture = e.target.querySelector && e.target.querySelector('img, video');
      if (picture) e.target.setAttribute('data-legacy-outline', '');
      else if (e.target.removeAttribute) e.target.removeAttribute('data-legacy-outline');
    },
    true,
  );
  if (noGap || noRatio) {
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
  }
})();
