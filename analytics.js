/* Visit analytics (Umami Cloud). Loads before umami-tracker.js.

   umami-tracker.js is an unedited copy of https://cloud.umami.is/script.js,
   saved on 2026-11-30 and served from this site, so a change on Umami's side
   cannot change the code visitors run. To update it, read the new file first.
   sha256 417a0b92f86899cb94acadcfabc431f1dbff2cb8d2b131f029580e3fd26713dd

   The website ID is public by design. It is not a password or an API key.
   While it is empty, nothing is sent. Terminal text is never read here. */
(function () {
  'use strict';

  var WEBSITE_ID = '8cfb6df5-79ea-415e-b779-8ec5a15271dd';
  var HOSTS = ['sai-eshwar-portfolio.vercel.app', 'sesh5.github.io'];
  var UTM = ['utm_source', 'utm_medium', 'utm_campaign'];
  var LABEL = /^[a-z0-9][a-z0-9_-]{0,59}$/;   // no @, spaces or dots, so no email addresses
  var DWELL = 2000;                           // ms in view before it counts as viewed

  // Keep the path and well-formed UTM labels. Drop every other parameter.
  function cleanUrl(raw) {
    try {
      var u = new URL(raw, location.href), keep = new URLSearchParams();
      UTM.forEach(function (k) {
        var v = (u.searchParams.get(k) || '').toLowerCase();
        if (LABEL.test(v)) keep.set(k, v);
      });
      var q = keep.toString();
      return u.pathname + (q ? '?' + q : '');
    } catch (e) { return '/'; }
  }

  // Keep which site sent the visitor, never the full address of the page.
  function cleanReferrer(raw) {
    try {
      var u = new URL(raw);
      return /^https?:$/.test(u.protocol) && u.origin !== location.origin ? u.origin + '/' : '';
    } catch (e) { return ''; }
  }

  // Only these fields leave the browser. A new tracker field is dropped by default.
  function beforeSend(type, p) {
    if (type !== 'event' || navigator.globalPrivacyControl) return false;
    var out = {
      website: p.website, hostname: p.hostname, screen: p.screen,
      language: p.language, title: p.title,
      url: cleanUrl(p.url), referrer: cleanReferrer(p.referrer)
    };
    if (p.name) { out.name = p.name; if (p.data) out.data = p.data; }
    return out;
  }

  window.umamiConfig = {
    websiteId: WEBSITE_ID,
    hostUrl: 'https://gateway.umami.is',
    domains: HOSTS,
    excludeHash: true,
    doNotTrack: true,
    beforeSend: beforeSend
  };

  function track(name, data) {
    try { if (WEBSITE_ID && window.umami) window.umami.track(name, data); } catch (e) {}
  }

  // Clicks. Umami's data-umami-event attribute is not used: on a same-tab link
  // it cancels the click and sets location.href, which skips `download`.
  function placeOf(el) {
    var part = el.closest('[data-part]');
    if (part) return part.getAttribute('data-part');
    if (el.closest('#cliOverlay')) return 'terminal';
    if (el.closest('#bar')) return 'header';
    if (el.closest('#contact')) return 'contact';
    return 'other';
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href');
    if (href === 'Sai_Eshwar_Resume.pdf') track('CV download', { place: placeOf(a) });
    else if (href.indexOf('mailto:') === 0) track('Email click', { place: placeOf(a) });
    else if (/^https:\/\/(www\.)?linkedin\.com\//.test(href)) track('LinkedIn click', { place: placeOf(a) });
  }, true);

  // cli.js announces that the terminal opened, and nothing about what is typed.
  document.addEventListener('sai:terminal-open', function () { track('Terminal open'); });

  // Views count once per page load, and only after DWELL, so a fast scroll or a
  // jump through the story does not mark everything on the way as viewed.
  var seen = {};
  function viewed(name, data, key) {
    if (seen[key] || document.hidden) return;
    seen[key] = true;
    track(name, data);
  }

  var chapterTimer;
  document.addEventListener('sai:chapter', function (e) {
    clearTimeout(chapterTimer);
    var id = e.detail.id, label = e.detail.label;
    chapterTimer = setTimeout(function () {
      var story = document.getElementById('story').getBoundingClientRect();
      if (story.bottom < innerHeight * 0.5) return;
      if (/^w\d+$/.test(id)) viewed('Project viewed', { project: label }, id);
      else if (id !== 'intro' && id !== 'hero') viewed('Section viewed', { section: label }, id);
    }, DWELL);
  });

  if ('IntersectionObserver' in window) {
    var timers = {};
    var NAMES = { experience: 'Experience', glance: 'All projects', credentials: 'Credentials', contact: 'Contact' };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var id = en.target.id;
        clearTimeout(timers[id]);
        if (en.isIntersecting) timers[id] = setTimeout(function () {
          viewed('Section viewed', { section: NAMES[id] }, id);
        }, DWELL);
      });
    }, { rootMargin: '-40% 0px -40% 0px' });
    Object.keys(NAMES).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }
})();
