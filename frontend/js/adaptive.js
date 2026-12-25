/* moinfo AI Studio — Automatic device, browser & performance adaptation */
(function () {
  'use strict';

  const root = document.documentElement;

  function detectBrowser(ua, brand) {
    if (/Edg\//.test(ua)) return 'edge';
    if (/OPR\/|Opera/.test(ua)) return 'opera';
    if (/SamsungBrowser/.test(ua)) return 'samsung';
    if (/Firefox\//.test(ua)) return 'firefox';
    if (/Chrome\/|Chromium\//.test(ua) || brand === 'Chromium') return 'chrome';
    if (/Safari\//.test(ua)) return 'safari';
    return 'other';
  }

  function detect() {
    const ua = navigator.userAgent || '';
    const brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
    const brand = brands.find((b) => /Chromium|Google Chrome|Microsoft Edge/.test(b.brand))?.brand || '';
    const w = window.innerWidth || root.clientWidth;
    const h = window.innerHeight || root.clientHeight;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    const touch = coarse || navigator.maxTouchPoints > 0;
    const mobileUA = /Android.*Mobile|iPhone|iPod|Windows Phone|Mobile Safari/i.test(ua);
    const tabletUA = /iPad|Tablet|PlayBook|Silk/i.test(ua) ||
      (navigator.userAgentData && navigator.userAgentData.mobile === false && touch);

    let type = 'desktop';
    if (mobileUA && w < 900) type = 'mobile';
    else if (w <= 640) type = 'mobile';
    else if (tabletUA && w <= 1366) type = 'tablet';
    else if (coarse && !fine && w <= 1280) type = 'tablet';
    else if (w <= 900) type = 'tablet';

    const orientation = w >= h ? 'landscape' : 'portrait';
    const dpr = Math.min(3, Math.max(1, Math.round(window.devicePixelRatio || 1)));
    const cores = navigator.hardwareConcurrency || 8;
    const memory = navigator.deviceMemory || 8;
    const saveData = !!(navigator.connection && navigator.connection.saveData);
    const lowPower = saveData || cores <= 4 || memory <= 4 || type === 'mobile';

    const info = {
      type,
      orientation,
      touch,
      coarse,
      browser: detectBrowser(ua, brand),
      dpr,
      lowPower,
      width: w,
      height: h,
      isDesktop: type === 'desktop',
      isTablet: type === 'tablet',
      isMobile: type === 'mobile'
    };

    root.setAttribute('data-device', type);
    root.setAttribute('data-orientation', orientation);
    root.setAttribute('data-browser', info.browser);
    root.setAttribute('data-touch', touch ? 'yes' : 'no');
    root.setAttribute('data-dpr', String(dpr));
    root.setAttribute('data-low-power', lowPower ? 'yes' : 'no');
    root.style.setProperty('--app-vh', (h * 0.01) + 'px');

    const badge = document.getElementById('deviceAutoBadge');
    if (badge) {
      const names = { desktop: 'سطح مكتب', tablet: 'تابلت', mobile: 'موبايل' };
      badge.textContent = '⌁ تكيّف تلقائي: ' + names[type];
      badge.title = `تم الكشف تلقائياً عن ${names[type]} (${info.browser}) — ${orientation}`;
    }
    window.moinfoDevice = info;
    return info;
  }

  let timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(detect, 120);
  }

  detect();
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(detect, 220), { passive: true });
  if (window.matchMedia) {
    const mq = window.matchMedia('(pointer: coarse)');
    mq.addEventListener?.('change', detect);
  }
  window.moinfoDetectDevice = detect;
})();
