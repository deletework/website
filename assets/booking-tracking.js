/* deletework booking attribution and Calendly conversion tracking. */
(function () {
  'use strict';
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  var STORAGE_KEY = 'deletework_utm';
  var current = {};

  function readStored() {
    try {
      var stored = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || '{}');
      return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
    } catch (e) { return {}; }
  }

  var incoming = {};
  var hasIncoming = false;
  new URLSearchParams(window.location.search).forEach(function (value, key) {
    if (key.indexOf('utm_') === 0 && value !== '') {
      incoming[key] = value;
      hasIncoming = true;
    }
  });
  current = hasIncoming ? incoming : readStored();
  if (hasIncoming) {
    try { window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(current)); } catch (e) { /* use memory */ }
  }

  function getUtm() {
    var out = {};
    KEYS.forEach(function (key) {
      if (typeof current[key] === 'string' && current[key] !== '') { out[key] = current[key]; }
    });
    return out;
  }

  function withUtm(href) {
    var url = new URL(href, window.location.href);
    var utm = getUtm();
    Object.keys(utm).forEach(function (key) { url.searchParams.set(key, utm[key]); });
    return url.href;
  }

  window.DWTracking = { getUtm: getUtm, withUtm: withUtm };

  if (!/^\/book(?:\.html)?\/?$/.test(window.location.pathname)) { return; }

  function fillForm() {
    var form = document.querySelector('[data-book-form]');
    if (!form) { return; }
    var utm = getUtm();
    KEYS.forEach(function (key) {
      var input = form.querySelector('input[type="hidden"][name="' + key + '"]');
      if (!input) {
        input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        form.appendChild(input);
      }
      input.defaultValue = utm[key] || '';
      input.value = utm[key] || '';
    });
  }

  function apply() {
    if (!Object.keys(getUtm()).length) { fillForm(); return; }
    document.querySelectorAll('.calendly-inline-widget[data-url]').forEach(function (widget) {
      var next = withUtm(widget.getAttribute('data-url'));
      widget.setAttribute('data-url', next);
      var frame = widget.querySelector('iframe');
      if (frame && frame.src) {
        var frameUrl = new URL(frame.src, window.location.href);
        var mismatch = false;
        var utm = getUtm();
        Object.keys(utm).forEach(function (key) {
          if (frameUrl.searchParams.get(key) !== utm[key]) { mismatch = true; }
        });
        if (mismatch && frameUrl.origin === 'https://calendly.com') {
          frame.src = withUtm(frame.src);
        }
      }
    });
    document.querySelectorAll('[data-booking-direct]').forEach(function (link) {
      var href = link.getAttribute('href') || '';
      if (href.indexOf('https://calendly.com/') === 0) { link.setAttribute('href', withUtm(href)); }
    });
    fillForm();
  }

  document.addEventListener('submit', function (e) {
    if (e.target && e.target.matches && e.target.matches('[data-book-form]')) { fillForm(); }
  }, true);

  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('[data-booking-direct]');
    if (!link || !Object.keys(getUtm()).length) { return; }
    var href = link.getAttribute('href') || '';
    if (href.indexOf('https://calendly.com/') === 0) { link.setAttribute('href', withUtm(href)); }
  }, true);

  var seen = {};
  window.addEventListener('message', function (e) {
    if (e.origin !== 'https://calendly.com') { return; }
    if (!e.data || e.data.event !== 'calendly.event_scheduled') { return; }
    var payload = e.data.payload || {};
    var id = (payload.invitee && payload.invitee.uri) || (payload.event && payload.event.uri) || '';
    if (id && seen[id]) { return; }
    if (typeof window.gtag !== 'function') { return; }
    var params = getUtm();
    params.send_to = 'G-CDH1745BPD';
    try {
      window.gtag('event', 'booking_scheduled', params);
      if (id) { seen[id] = true; }
    } catch (err) { /* ignore */ }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }
})();
