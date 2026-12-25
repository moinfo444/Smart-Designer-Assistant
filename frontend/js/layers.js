/* moinfo AI Studio — Fabric.js layer editor with ordering, opacity & undo/redo */
(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  let fabricCanvas = null;
  let loading = null;
  let undoStack = [];
  let redoStack = [];
  let panelOpen = false;

  function snapshot() {
    if (!fabricCanvas) return null;
    return JSON.stringify(fabricCanvas.toObject(['id', 'moinfoName']));
  }

  function pushUndo() {
    const snap = snapshot();
    if (!snap) return;
    undoStack.push(snap);
    if (undoStack.length > 50) undoStack.shift();
    redoStack = [];
    syncButtons();
  }

  function restore(json) {
    if (!fabricCanvas) return;
    fabricCanvas.loadFromJSON(json, () => {
      fabricCanvas.renderAll();
      renderLayerList();
      syncButtons();
    });
  }

  function undo() {
    if (undoStack.length < 2) return;
    redoStack.push(undoStack.pop());
    restore(undoStack[undoStack.length - 1]);
  }

  function redo() {
    if (!redoStack.length) return;
    const next = redoStack.pop();
    undoStack.push(next);
    restore(next);
  }

  function syncButtons() {
    const u = $('#layerUndoBtn'), r = $('#layerRedoBtn');
    if (u) u.disabled = undoStack.length < 2;
    if (r) r.disabled = !redoStack.length;
  }

  function renderLayerList() {
    const list = $('#layerList');
    if (!list || !fabricCanvas) return;
    list.innerHTML = '';
    const objs = fabricCanvas.getObjects().slice().reverse();
    objs.forEach((obj) => {
      const li = document.createElement('li');
      const icon = obj.type === 'i-text' || obj.type === 'text' ? '✍' :
        obj.type === 'image' ? '🖼' : obj.type === 'circle' ? '⚪' : obj.type === 'star' ? '✦' : '▭';
      li.textContent = `${icon} ${obj.moinfoName || obj.type}`;
      if (fabricCanvas.getActiveObject() === obj) li.classList.add('active');
      li.onclick = () => {
        fabricCanvas.setActiveObject(obj);
        fabricCanvas.requestRenderAll();
        $('#layerOpacity').value = Math.round((obj.opacity ?? 1) * 100);
        $('#layerOpacityVal').textContent = $('#layerOpacity').value + '%';
        renderLayerList();
      };
      list.appendChild(li);
    });
  }

  function loadFabric() {
    if (window.fabric) return Promise.resolve(window.fabric);
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/fabric.min.js';
      s.onload = () => window.fabric ? resolve(window.fabric) : reject(new Error('تعذّر تحميل محرر الطبقات'));
      s.onerror = () => reject(new Error('تعذّر تحميل محرر الطبقات (vendor/fabric.min.js)'));
      document.head.appendChild(s);
    });
    return loading;
  }

  async function initCanvas() {
    const fab = await loadFabric();
    if (!fabricCanvas) {
      const el = $('#layerCanvas');
      const studio = $('#studioCanvas');
      fabricCanvas = new fab.Canvas(el, {
        preserveObjectStacking: true,
        backgroundColor: '#ffffff',
        width: studio ? studio.width : 640,
        height: studio ? studio.height : 440
      });
      if (studio) {
        const bgData = studio.toDataURL('image/png');
        fab.Image.fromURL(bgData, (img) => {
          img.set({ selectable: false, evented: false, moinfoName: 'الخلفية (مرجع)' });
          fabricCanvas.add(img);
          fabricCanvas.sendObjectToBack(img);
          fabricCanvas.renderAll();
          pushUndo();
        });
      }
      fabricCanvas.on('object:modified', () => { pushUndo(); renderLayerList(); });
      fabricCanvas.on('selection:created', renderLayerList);
      fabricCanvas.on('selection:updated', renderLayerList);
      fabricCanvas.on('selection:cleared', renderLayerList);
      fabricCanvas.on('object:added', renderLayerList);
      fabricCanvas.on('object:removed', renderLayerList);
      pushUndo();
    }
    return fabricCanvas;
  }

  function addObject(obj, name) {
    if (!fabricCanvas) return;
    obj.moinfoName = name;
    fabricCanvas.add(obj).setActiveObject(obj);
    fabricCanvas.requestRenderAll();
    pushUndo();
    renderLayerList();
  }

  function openPanel() {
    const panel = $('#layersPanel');
    const ws = $('#splitWorkspace');
    if (!panel || !ws) return;
    panelOpen = !panelOpen;
    panel.hidden = !panelOpen;
    ws.classList.toggle('inspector-closed', !panelOpen);
    $('#toggleLayersBtn')?.classList.toggle('active', panelOpen);
    if (panelOpen) {
      initCanvas().catch((err) => window.moinfoUi?.showNotice({
        type: 'error', icon: '🧩', title: 'محرر الطبقات', text: err.message
      }));
    } else if (fabricCanvas) {
      fabricCanvas.discardActiveObject().renderAll();
    }
  }

  function bind() {
    $('#toggleLayersBtn')?.addEventListener('click', openPanel);
    $('#closeLayersBtn')?.addEventListener('click', openPanel);
    $('#wsQuickCompareBtn')?.addEventListener('click', () => window.moinfoWorkspace?.toggleCompare());

    const needCanvas = (selector, fn) => {
      const el = $(selector);
      if (el) el.addEventListener('click', async () => {
        try { await initCanvas(); fn(); }
        catch (err) { window.moinfoShowToast?.(err.message); }
      });
    };

    needCanvas('#addTextLayerBtn', () => {
      addObject(new window.fabric.IText('مoinfo', {
        left: 180, top: 160, fontSize: 48, fontWeight: '900',
        fill: '#f97316', fontFamily: 'Cairo', charSpacing: 10
      }), 'نص عربي');
    });
    needCanvas('#addRectLayerBtn', () => {
      addObject(new window.fabric.Rect({
        left: 120, top: 110, width: 180, height: 110,
        fill: 'rgba(14,165,233,0.75)', rx: 14, ry: 14
      }), 'مستطيل');
    });
    needCanvas('#addCircleLayerBtn', () => {
      addObject(new window.fabric.Circle({
        left: 260, top: 140, radius: 60, fill: 'rgba(250,204,21,0.8)'
      }), 'دائرة');
    });
    needCanvas('#addStarLayerBtn', () => {
      addObject(new window.fabric.Polygon({
        points: [[50, 0], [65, 35], [100, 38], [72, 60], [82, 95], [50, 75], [18, 95], [28, 60], [0, 38], [35, 35]].map(([x, y]) => ({ x, y })),
        left: 250, top: 120, fill: '#facc15'
      }), 'زخرفة نجمة');
    });
    needCanvas('#addImageLayerBtn', () => $('#layerImageInput')?.click());

    $('#layerImageInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => window.fabric.Image.fromURL(reader.result, (img) => {
        img.scaleToWidth(220);
        addObject(img, file.name.slice(0, 24));
      });
      reader.readAsDataURL(file);
      e.target.value = '';
    });

    $('#layerOpacity')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      $('#layerOpacityVal').textContent = val + '%';
      const obj = fabricCanvas?.getActiveObject();
      if (obj) { obj.set('opacity', val / 100); fabricCanvas.requestRenderAll(); }
    });
    $('#layerOpacity')?.addEventListener('change', pushUndo);

    needCanvas('#layerUpBtn', () => {
      const obj = fabricCanvas.getActiveObject();
      if (obj) { fabricCanvas.bringObjectForward(obj); pushUndo(); renderLayerList(); }
    });
    needCanvas('#layerDownBtn', () => {
      const obj = fabricCanvas.getActiveObject();
      if (obj) { fabricCanvas.sendObjectBackwards(obj); pushUndo(); renderLayerList(); }
    });
    needCanvas('#layerDeleteBtn', () => {
      const obj = fabricCanvas.getActiveObject();
      if (obj) { fabricCanvas.remove(obj); pushUndo(); renderLayerList(); }
    });
    $('#layerUndoBtn')?.addEventListener('click', undo);
    $('#layerRedoBtn')?.addEventListener('click', redo);

    $('#applyLayersBtn')?.addEventListener('click', () => {
      if (!fabricCanvas) return;
      const dataUrl = fabricCanvas.toDataURL({ format: 'png', multiplier: 2 });
      const img = new Image();
      img.onload = () => {
        if (window.moinfoState) window.moinfoState.uploadedImg = img;
        window.moinfoRenderCanvas?.();
        window.moinfoWorkspace?.setBeforeFromStudio();
        window.moinfoShowToast?.('تم تطبيق الطبقات على التصميم ✓');
      };
      img.src = dataUrl;
    });

    const download = (href, name) => {
      const a = document.createElement('a');
      a.href = href; a.download = name; a.click();
    };
    $('#exportLayersPngBtn')?.addEventListener('click', () => {
      if (!fabricCanvas) return;
      download(fabricCanvas.toDataURL({ format: 'png', multiplier: 3 }), 'moinfo-layers.png');
    });
    $('#exportLayersSvgBtn')?.addEventListener('click', () => {
      if (!fabricCanvas) return;
      const svg = fabricCanvas.toSVG();
      download(URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), 'moinfo-layers.svg');
    });

    document.addEventListener('keydown', (e) => {
      if (!panelOpen || !fabricCanvas) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        const obj = fabricCanvas.getActiveObject();
        if (obj) { fabricCanvas.remove(obj); pushUndo(); renderLayerList(); }
      }
    });
  }

  window.moinfoLayers = { openPanel, initCanvas, isOpen: () => panelOpen };
  document.addEventListener('DOMContentLoaded', bind);
})();
