/* moinfo AI Studio — Split Workspace: Zoom & Pan + Before/After comparison */
(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const ws = {
    zoom: 1,
    panX: 0,
    panY: 0,
    panEnabled: true,
    compare: false,
    comparePos: 50,
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    beforeData: null
  };

  function applyTransform() {
    const el = $('#wsTransform');
    if (!el) return;
    el.style.transform = `translate(${ws.panX}px, ${ws.panY}px) scale(${ws.zoom})`;
    const label = $('#zoomLevelLabel');
    if (label) label.textContent = Math.round(ws.zoom * 100) + '%';
  }

  function setZoom(next) {
    ws.zoom = Math.max(0.2, Math.min(4, Math.round(next * 100) / 100));
    applyTransform();
  }

  function fit() {
    const vp = $('#wsViewport');
    const canvas = $('#studioCanvas');
    if (!vp || !canvas) return;
    const pad = window.moinfoDevice?.isMobile ? 16 : window.moinfoDevice?.isTablet ? 24 : 36;
    const rx = (vp.clientWidth - pad) / canvas.width;
    const ry = (vp.clientHeight - pad) / canvas.height;
    ws.zoom = Math.max(0.2, Math.min(2, Math.min(rx, ry)));
    ws.panX = 0;
    ws.panY = 0;
    applyTransform();
  }

  function reset() {
    ws.zoom = 1; ws.panX = 0; ws.panY = 0;
    applyTransform();
  }

  function setBeforeFromStudio() {
    const canvas = $('#studioCanvas');
    const before = $('#compareBefore');
    if (!canvas || !before) return;
    ws.beforeData = canvas.toDataURL('image/png');
    before.style.backgroundImage = `url("${ws.beforeData}")`;
    before.style.setProperty('--compare-w', canvas.width + 'px');
    before.style.setProperty('--compare-h', canvas.height + 'px');
    updateComparePos(ws.comparePos);
  }

  function updateComparePos(pct) {
    ws.comparePos = Math.max(2, Math.min(98, pct));
    const before = $('#compareBefore');
    const divider = $('#compareDivider');
    if (before) before.style.width = ws.comparePos + '%';
    if (divider) divider.style.left = ws.comparePos + '%';
  }

  function toggleCompare(force) {
    ws.compare = typeof force === 'boolean' ? force : !ws.compare;
    const wrap = $('#compareWrap');
    const btn = $('#compareToggleBtn');
    const qbtn = $('#wsQuickCompareBtn');
    if (ws.compare && !ws.beforeData) setBeforeFromStudio();
    if (wrap) wrap.hidden = !ws.compare;
    btn?.classList.toggle('active', ws.compare);
    qbtn?.classList.toggle('active', ws.compare);
  }

  function bind() {
    const vp = $('#wsViewport');
    const divider = $('#compareDivider');

    $('#zoomInBtn')?.addEventListener('click', () => setZoom(ws.zoom * 1.2));
    $('#zoomOutBtn')?.addEventListener('click', () => setZoom(ws.zoom / 1.2));
    $('#zoomFitBtn')?.addEventListener('click', fit);
    $('#zoomResetBtn')?.addEventListener('click', reset);
    $('#wsQuickFitBtn')?.addEventListener('click', fit);
    $('#compareToggleBtn')?.addEventListener('click', () => toggleCompare());
    $('#panToggleBtn')?.addEventListener('click', (e) => {
      ws.panEnabled = !ws.panEnabled;
      e.currentTarget.classList.toggle('active', ws.panEnabled);
      vp?.classList.toggle('pan-disabled', !ws.panEnabled);
    });
    $('#panToggleBtn')?.classList.add('active');

    // Wheel zoom
    vp?.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey && !e.altKey) return;
      e.preventDefault();
      setZoom(ws.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12));
    }, { passive: false });

    // Pan drag + two-finger pinch zoom (touch devices)
    const pointers = new Map();
    let pinchStartDist = 0;
    let pinchStartZoom = 1;
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    vp?.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#compareDivider') || e.target.closest('canvas')) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        pinchStartDist = dist(a, b);
        pinchStartZoom = ws.zoom;
        ws.dragging = false;
        return;
      }
      if (!ws.panEnabled && e.button !== 1) return;
      ws.dragging = true;
      ws.startX = e.clientX; ws.startY = e.clientY;
      ws.originX = ws.panX; ws.originY = ws.panY;
      vp.classList.add('panning');
      vp.setPointerCapture?.(e.pointerId);
    });
    vp?.addEventListener('pointermove', (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && pinchStartDist > 0) {
        const [a, b] = Array.from(pointers.values());
        setZoom(pinchStartZoom * (dist(a, b) / pinchStartDist));
        return;
      }
      if (!ws.dragging) return;
      ws.panX = ws.originX + (e.clientX - ws.startX);
      ws.panY = ws.originY + (e.clientY - ws.startY);
      applyTransform();
    });
    const endDrag = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchStartDist = 0;
      ws.dragging = false;
      vp?.classList.remove('panning');
    };
    vp?.addEventListener('pointerup', endDrag);
    vp?.addEventListener('pointercancel', endDrag);
    vp?.addEventListener('dblclick', fit);

    // Auto-fit whenever the studio opens (no manual device/zoom selection)
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-run]')) setTimeout(fit, 90);
    }, true);
    document.addEventListener('DOMContentLoaded', () => {
      const origOpen = window.moinfoOpenStudio;
      if (origOpen) window.moinfoOpenStudio = (id) => { origOpen(id); setTimeout(fit, 90); };
    });

    // Before / after handle drag
    const startCompareDrag = (e) => {
      e.preventDefault(); e.stopPropagation();
      const wrap = $('#compareWrap');
      const move = (ev) => {
        const rect = wrap.getBoundingClientRect();
        updateComparePos(((ev.clientX - rect.left) / rect.width) * 100);
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    };
    divider?.addEventListener('pointerdown', startCompareDrag);

    // One-tap upload inside workspace
    $('#wsQuickUploadBtn')?.addEventListener('click', () => $('#wsQuickUploadInput')?.click());
    $('#wsQuickUploadInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          if (window.moinfoState) window.moinfoState.uploadedImg = img;
          window.moinfoRenderCanvas?.();
          setBeforeFromStudio();
          window.moinfoShowToast?.('تم رفع الصورة بلمسة واحدة ✓');
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });
    $('#wsQuickAiBtn')?.addEventListener('click', () => $('#aiGenerateOnlineBtn')?.click());

    // Refresh "before" snapshot after opening/closing transitions
    let t = null;
    $('#studioModal')?.addEventListener('transitionend', () => {
      clearTimeout(t);
      t = setTimeout(() => { if (ws.compare) setBeforeFromStudio(); }, 100);
    });

    document.addEventListener('keydown', (e) => {
      const open = $('#studioModal')?.classList.contains('open');
      if (!open) return;
      if ((e.ctrlKey || e.metaKey) && e.key === '0') { e.preventDefault(); fit(); }
      else if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) { e.preventDefault(); setZoom(ws.zoom * 1.2); }
      else if ((e.ctrlKey || e.metaKey) && e.key === '-') { e.preventDefault(); setZoom(ws.zoom / 1.2); }
      else if (e.key === 'Escape') window.moinfoCloseStudio?.();
    });

    $('#studioModal')?.addEventListener('click', (e) => {
      if (e.target === $('#studioModal')) {
        setTimeout(() => { if (ws.compare) setBeforeFromStudio(); }, 120);
      }
    });

    window.addEventListener('resize', () => {
      if ($('#studioModal')?.classList.contains('open')) fit();
    });

    applyTransform();
  }

  window.moinfoWorkspace = { setZoom, fit, reset, setBeforeFromStudio, toggleCompare, getState: () => ({ ...ws }) };
  document.addEventListener('DOMContentLoaded', bind);
})();
