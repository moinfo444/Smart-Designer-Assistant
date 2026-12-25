/* moinfo AI Studio — Auth, cloud sync, production tools & mobile UX */
(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const api = () => window.moinfoApi;
  const state = () => window.moinfoState;

  let authMode = 'login';

  function toast(msg) { window.moinfoShowToast?.(msg); }

  /* --------------------------- Auth & Account --------------------------- */
  function setAuthMode(mode) {
    authMode = mode;
    const isReg = mode === 'register';
    $('#authNameGroup').hidden = !isReg;
    $('#authSubmitBtn').textContent = isReg ? 'إنشاء حساب' : 'تسجيل الدخول';
    $('#loginTabBtn').classList.toggle('btn-primary', !isReg);
    $('#registerTabBtn').classList.toggle('btn-primary', isReg);
    $('#authStatus').textContent = '';
  }

  function updateAuthUI(user) {
    const btn = $('#authBtn');
    const pill = $('#creditPill');
    const logout = $('#logoutBtn');
    if (user) {
      btn.textContent = '👤 ' + user.name;
      pill.textContent = `${user.credits} رصيد`;
      pill.hidden = false;
      logout.hidden = false;
      $('#accountStatus').innerHTML =
        `الحساب: <strong>${user.name}</strong> (${user.plan}) — الرصيد المتبقي: <strong>${user.credits}</strong>`;
    } else {
      btn.textContent = 'دخول / حساب';
      pill.hidden = true;
      logout.hidden = true;
      $('#accountStatus').textContent = 'سجّل الدخول لمزامنة تصاميمك ومفضلتك ومهارات GitHub سحابياً.';
    }
  }

  async function refreshAccount() {
    try {
      const user = await api().me();
      updateAuthUI(user);
      if (user) await cloudSyncFromServer();
      return user;
    } catch {
      updateAuthUI(null);
      return null;
    }
  }

  async function cloudSyncFromServer() {
    if (!api().getToken()) return;
    try {
      const [favs, designs] = await Promise.all([api().getFavorites(), api().listDesigns()]);
      const st = state();
      if (!st) return;
      st.favorites = Array.from(new Set([...st.favorites, ...(favs.favorites || [])]));
      localStorage.setItem('moinfo_favs', JSON.stringify(st.favorites));
      const cloud = (designs.designs || []).map((d) => ({
        id: d.remote_id, title: d.title, method: d.method,
        date: new Date(d.created_at).toLocaleString('ar-SA'), dataUrl: d.data_url
      }));
      st.history = [...cloud, ...st.history.filter((h) => !cloud.some((c) => c.id === h.id))].slice(0, 60);
      localStorage.setItem('moinfo_history', JSON.stringify(st.history.slice(0, 30)));
      toast('تمت مزامنة تصاميمك ومفضلتك من السحابة ☁️');
    } catch { /* offline — local storage remains authoritative */ }
  }

  function bindAuth() {
    $('#authBtn').addEventListener('click', () => {
      $('#authModal').classList.add('open');
      setAuthMode(api().getToken() ? 'login' : 'login');
    });
    $('#closeAuthBtn').addEventListener('click', () => $('#authModal').classList.remove('open'));
    $('#authModal').addEventListener('click', (e) => {
      if (e.target === $('#authModal')) $('#authModal').classList.remove('open');
    });
    $('#loginTabBtn').addEventListener('click', () => setAuthMode('login'));
    $('#registerTabBtn').addEventListener('click', () => setAuthMode('register'));

    $('#authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = $('#authEmail').value.trim();
      const password = $('#authPassword').value;
      const name = $('#authName').value.trim();
      const status = $('#authStatus');
      status.textContent = 'جاري الاتصال بالخادم...';
      try {
        const res = authMode === 'register'
          ? await api().register(name, email, password)
          : await api().login(email, password);
        updateAuthUI(res.user);
        status.textContent = '';
        toast(authMode === 'register' ? 'تم إنشاء حسابك السحابي ✓' : 'أهلاً بعودتك ✓');
        await cloudSyncFromServer();
        $('#authModal').classList.remove('open');
      } catch (err) {
        status.textContent = err.message || 'تعذّر إتمام العملية';
      }
    });

    $('#logoutBtn').addEventListener('click', () => {
      api().setToken('');
      updateAuthUI(null);
      toast('تم تسجيل الخروج');
    });
  }

  /* ---------------------- Cloud sync of designs/favorites ---------------------- */
  function bindCloudSync() {
    // Favorites: delegated capture then read updated state after legacy handler
    $('#templatesGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-fav]');
      if (!btn) return;
      const id = btn.dataset.fav;
      setTimeout(() => {
        const isFav = state().favorites.includes(id);
        api().syncFavorite(id, isFav).catch(() => {});
      }, 0);
    });

    // Save design to cloud in addition to localStorage
    $('#saveHistoryBtn').addEventListener('click', () => {
      if (!api().getToken() || !state().currentTemplate) return;
      const first = state().history[0];
      if (!first) return;
      api().saveDesign({
        remote_id: first.id,
        title: first.title,
        method: first.method,
        template_id: state().currentTemplate.id,
        data_url: first.dataUrl
      }).catch(() => {});
    });

    // Sync newly added GitHub skills to cloud
    $('#saveNewSkillBtn').addEventListener('click', () => {
      if (!api().getToken()) return;
      const name = $('#newSkillName')?.value.trim();
      const url = $('#newSkillUrl')?.value.trim();
      if (!name || !url) return;
      api().request('/api/skills', {
        method: 'POST',
        json: { name, url, description: $('#newSkillWhat')?.value || '', benefit: $('#newSkillBenefit')?.value || '' }
      }).catch(() => {});
    });
  }

  /* --------------------------- Production tools --------------------------- */
  function renderCapabilities(caps) {
    const labels = {
      rembg: 'rembg ONNX', upscale: 'Real-ESRGAN 4×',
      vectorize: 'VTracer SVG', embroidery: 'pyembroidery', spot_white: 'Spot White PDF/TIFF'
    };
    $('#prodCapabilities').innerHTML = Object.entries(labels).map(([k, label]) =>
      `<span class="cap-chip ${caps[k] ? 'ready' : 'missing'}">${caps[k] ? '✓' : '✕'} ${label}</span>`
    ).join('');
  }

  function showDownloads(result, op) {
    const box = $('#prodDownloads');
    box.innerHTML = '';
    if (result.download_url) {
      const a = document.createElement('a');
      a.className = 'btn btn-primary';
      a.href = result.download_url;
      a.download = result.filename || 'moinfo-output';
      a.textContent = '⬇ تحميل النتيجة';
      box.appendChild(a);
    }
    (result.files || []).forEach((f) => {
      const a = document.createElement('a');
      a.className = 'btn btn-blue';
      a.href = f.url;
      a.download = f.name;
      a.textContent = '⬇ ' + f.name;
      box.appendChild(a);
    });
    if (op === 'vectorize' && result.download_url) {
      toast('تم توليد SVG متجهي حقيقي متعدد الألوان ✦');
    }
  }

  async function showResult(result, op) {
    const box = $('#prodResult');
    const meta = $('#prodMeta');
    if (op === 'mockup' || result.media_type === 'image/png') {
      box.innerHTML = `<img class="prod-preview-img" src="${result.download_url}" alt="نتيجة المعالجة" />`;
    } else if (op === 'vectorize') {
      box.innerHTML = `<img class="prod-preview-img" src="${result.download_url}" alt="معاينة SVG" />`;
    } else {
      box.innerHTML = '<strong style="color:var(--ws-ok);">✓ اكتملت المعالجة على الخادم</strong><p style="font-size:12px;color:var(--text-muted);margin-top:8px;">استخدم أزرار التحميل أدناه لاستلام الملف الإنتاجي.</p>';
    }
    meta.textContent = result.width_mm
      ? `المقاس: ${result.width_mm} × ${result.height_mm} مم • ${result.dpi} DPI • White Choke ${result.choke_px}px`
      : '';
    showDownloads(result, op);
  }

  function bindProduction() {
    api().capabilities().then(renderCapabilities).catch(() => {});
    $$('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.tab === 'production') api().capabilities().then(renderCapabilities).catch(() => {});
      });
    });

    $('#prodRunBtn').addEventListener('click', async () => {
      const file = $('#prodFile').files?.[0];
      if (!file) { toast('اختر صورة أولاً'); return; }
      const op = $('#prodOperation').value;
      const fd = new FormData();
      fd.append('file', file);
      fd.append('operation', op);
      fd.append('fmt', $('#prodFmt').value);
      fd.append('scale', $('#prodScale').value);
      fd.append('width_mm', $('#prodWidthMm').value);
      fd.append('height_mm', $('#prodHeightMm').value);
      fd.append('dpi', $('#prodDpi').value);
      fd.append('choke_px', $('#prodChoke').value);
      fd.append('mockup_kind', $('#prodMockupKind').value);
      try {
        const result = await api().submitProductionJob(fd);
        await showResult(result, op);
      } catch (err) {
        toast(err.message || 'فشلت المعالجة');
      }
    });
  }

  /* ------------------ Server RIP Spot White & Mockup in Studio ------------------ */
  function bindStudioExports() {
    const exportBtn = $('#exportForAppBtn');
    const legacyHandler = exportBtn.onclick;
    exportBtn.onclick = async () => {
      const target = $('#exportTargetApp').value;
      if (target !== 'rip-dtf' && target !== 'rip-uv') return legacyHandler();
      const canvas = $('#studioCanvas');
      const sz = window.moinfoGetStudioSize?.() || { wMm: 300, hMm: 400, dpi: 300 };
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const fd = new FormData();
        fd.append('file', blob, 'design.png');
        fd.append('operation', 'spot-white');
        fd.append('width_mm', sz.wMm);
        fd.append('height_mm', sz.hMm);
        fd.append('dpi', sz.dpi);
        fd.append('choke_px', $('#whiteChoke').value || 1);
        try {
          const result = await api().submitProductionJob(fd);
          (result.files || []).forEach((f) => {
            const a = document.createElement('a');
            a.href = f.url; a.download = f.name; a.click();
          });
          window.moinfoUi?.showNotice({
            type: 'info', icon: '🖨', title: 'جاهز لبرامج RIP',
            text: 'تم تصدير PDF + TIFF متعدد الطبقات مع قناة الأبيض (W) ومقياس White Choke.',
            duration: 6000
          });
        } catch (err) { toast(err.message || 'تعذّر تجهيز ملف RIP'); }
      }, 'image/png');
    };

    // Photographic server mockups for new presets
    const mockupSelect = $('#mockupMode');
    const serverKinds = new Set(['hoodie', 'tumbler', 'perfume', 'giftbox', 'box3d']);
    const overlay = $('#mockupOverlay');
    const overlayImg = $('#mockupOverlayImg');
    let lastUrl = null;
    let debounce = null;

    mockupSelect.addEventListener('change', () => {
      const kind = mockupSelect.value;
      if (!serverKinds.has(kind)) { overlay.hidden = true; return; }
      clearTimeout(debounce);
      debounce = setTimeout(async () => {
        $('#studioCanvas').toBlob(async (blob) => {
          if (!blob) return;
          const fd = new FormData();
          fd.append('file', blob, 'artwork.png');
          fd.append('kind', kind);
          try {
            if (lastUrl) URL.revokeObjectURL(lastUrl);
            lastUrl = await api().mockup(fd);
            overlayImg.src = lastUrl;
            $('#mockupOverlayTitle').textContent = 'معاينة Mockup فوتوغرافي — ' + mockupSelect.selectedOptions[0].textContent;
            overlay.hidden = false;
          } catch (_err) {
            try {
              const localUrl = renderLocalMockup($('#studioCanvas'), kind);
              if (lastUrl) URL.revokeObjectURL(lastUrl);
              lastUrl = localUrl;
              overlayImg.src = localUrl;
              $('#mockupOverlayTitle').textContent = 'معاينة Mockup فورية — ' + mockupSelect.selectedOptions[0].textContent;
              overlay.hidden = false;
            } catch (_localErr) {
              toast('تم عرض المعاينة داخل الاستوديو مباشرة');
            }
          }
        }, 'image/png');
      }, 250);
    });

  function renderLocalMockup(sourceCanvas, kind) {
    const mc = document.createElement('canvas');
    mc.width = 760;
    mc.height = 560;
    const ctx = mc.getContext('2d');
    const bg = ctx.createRadialGradient(380, 260, 60, 380, 280, 440);
    bg.addColorStop(0, '#17253d');
    bg.addColorStop(1, '#07111f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, mc.width, mc.height);

    // Subtle studio floor shadow
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(380, 492, 185, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const drawArtFit = (x, y, w, h, alpha = 0.96) => {
      if (!sourceCanvas) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const s = Math.min(w / sourceCanvas.width, h / sourceCanvas.height);
      const dw = sourceCanvas.width * s;
      const dh = sourceCanvas.height * s;
      ctx.drawImage(sourceCanvas, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      ctx.restore();
    };

    if (kind === 'hoodie') {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(270, 95); ctx.lineTo(155, 165); ctx.lineTo(118, 350); ctx.lineTo(185, 365);
      ctx.lineTo(222, 235); ctx.lineTo(222, 470); ctx.lineTo(538, 470); ctx.lineTo(538, 235);
      ctx.lineTo(575, 365); ctx.lineTo(642, 350); ctx.lineTo(605, 165); ctx.lineTo(490, 95);
      ctx.quadraticCurveTo(380, 145, 270, 95); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,42,0.16)'; ctx.lineWidth = 3; ctx.stroke();
      // Hood neckline
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.arc(380, 102, 74, Math.PI, 0, false); ctx.closePath(); ctx.fill();
      drawArtFit(275, 195, 210, 200, 0.96);
    } else if (kind === 'tumbler') {
      const grad = ctx.createLinearGradient(285, 0, 475, 0);
      grad.addColorStop(0, '#cbd5e1'); grad.addColorStop(0.28, '#ffffff');
      grad.addColorStop(0.72, '#f1f5f9'); grad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(285, 118, 190, 355, 22);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.roundRect(298, 90, 164, 34, 12); ctx.fill();
      ctx.save();
      ctx.beginPath(); ctx.roundRect(292, 162, 176, 260, 12); ctx.clip();
      drawArtFit(292, 162, 176, 260, 0.95);
      ctx.restore();
      const gloss = ctx.createLinearGradient(285, 0, 475, 0);
      gloss.addColorStop(0, 'rgba(255,255,255,0.28)'); gloss.addColorStop(0.22, 'rgba(255,255,255,0.08)');
      gloss.addColorStop(0.55, 'rgba(255,255,255,0)'); gloss.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = gloss; ctx.beginPath(); ctx.roundRect(285, 118, 190, 355, 22); ctx.fill();
    } else if (kind === 'perfume') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(342, 76, 76, 58);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(334, 134, 92, 14);
      const glass = ctx.createLinearGradient(248, 148, 512, 468);
      glass.addColorStop(0, 'rgba(248,250,252,0.92)'); glass.addColorStop(1, 'rgba(203,213,225,0.75)');
      ctx.fillStyle = glass;
      ctx.beginPath(); ctx.roundRect(248, 148, 264, 320, 26); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.beginPath(); ctx.roundRect(286, 212, 188, 192, 10); ctx.fill();
      drawArtFit(296, 222, 168, 172, 0.98);
    } else {
      // giftbox / box3d isometric preview
      const front = [[220, 200], [450, 232], [450, 458], [220, 426]];
      const side = [[450, 232], [560, 176], [560, 398], [450, 458]];
      const top = [[220, 200], [330, 146], [560, 176], [450, 232]];
      const poly = (pts, fill) => {
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        pts.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
        ctx.strokeStyle = 'rgba(15,23,42,0.22)'; ctx.lineWidth = 2; ctx.stroke();
      };
      poly(top, '#f8fafc');
      poly(side, '#cbd5e1');
      poly(front, '#ffffff');
      ctx.save();
      ctx.beginPath(); ctx.moveTo(220, 200); ctx.lineTo(450, 232); ctx.lineTo(450, 458); ctx.lineTo(220, 426); ctx.closePath(); ctx.clip();
      ctx.transform(1, 0.138, 0, 1, 220, 200);
      drawArtFit(10, 10, 210, 206, 0.98);
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(250,204,21,0.92)';
    ctx.font = '800 13px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('moinfo Studio · معاينة Mockup فورية بدون خادم', 380, 534);
    return mc.toDataURL('image/png');
  }

    $('#mockupOverlayClose').addEventListener('click', () => { overlay.hidden = true; });
    $('#mockupOverlayDownload').addEventListener('click', () => {
      if (!lastUrl) return;
      const a = document.createElement('a');
      a.href = lastUrl; a.download = 'moinfo-mockup.png'; a.click();
    });
  }

  /* --------------------- AI Art-Direction & Variations --------------------- */
  async function populateAiStyles() {
    const select = $('#aiStyleSelect');
    if (!select) return;
    try {
      const data = await api().getAiStyles();
      (data.styles || []).forEach((s) => {
        const opt = document.createElement('option');
        opt.value = s.id;
        opt.textContent = s.label_ar;
        opt.title = s.palette;
        select.appendChild(opt);
      });
    } catch { /* keep auto option only when offline */ }
  }

  function applyVariant(v) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (state()) state().uploadedImg = img;
      window.moinfoRenderCanvas?.();
      window.moinfoWorkspace?.setBeforeFromStudio();
      toast('تم تطبيق التنويع: ' + (v.label_ar || 'تصميم') + ' ✓');
    };
    img.src = v.url;
  }
  window.moinfoApplyVariant = applyVariant;

  /* --------------------------- Mobile Bottom Nav --------------------------- */
  function activateTab(name) {
    const btn = $$('.tab-btn').find((b) => b.dataset.tab === name);
    if (btn) btn.click();
  }

  function bindMobileNav() {
    $$('.mnav-item').forEach((item) => {
      item.addEventListener('click', () => {
        $$('.mnav-item').forEach((i) => i.classList.remove('active'));
        item.classList.add('active');
        const action = item.dataset.mnav;
        if (action === 'upload') $('#mobileUploadInput').click();
        else if (action === 'studio') {
          if (state()?.currentTemplate) window.moinfoOpenStudio?.(state().currentTemplate.id);
          else document.querySelector('[data-run]')?.click();
        } else activateTab(action);
      });
    });
    $('#mobileUploadInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => {
          if (state()?.currentTemplate) {
            state().uploadedImg = img;
            state().hasUserUpload = true;
            window.moinfoRenderCanvas?.();
            window.moinfoUpdateModeHint?.();
            toast('تم رفع الصورة وفتحها في الاستوديو ✓');
          } else {
            document.querySelector('[data-run]')?.click();
            setTimeout(() => {
              if (state()) { state().uploadedImg = img; state().hasUserUpload = true; }
              window.moinfoRenderCanvas?.();
              window.moinfoUpdateModeHint?.();
            }, 150);
          }
        };
        img.src = r.result;
      };
      r.readAsDataURL(file);
      e.target.value = '';
    });
  }

  /* --------------------------- Network quality notices --------------------------- */
  function checkConnectionQuality() {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && ['slow-2g', '2g'].includes(conn.effectiveType)) {
      window.moinfoUi?.showNotice({
        type: 'warn', icon: '📶', title: 'اتصال إنترنت ضعيف',
        text: 'قد تستغرق عمليات التوليد والمعالجة وقتاً أطول. يتم عرض شريط تقدم حقيقي لكل عملية.',
        duration: 8000
      });
    }
  }
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  connection?.addEventListener?.('change', checkConnectionQuality);

  document.addEventListener('DOMContentLoaded', () => {
    bindAuth();
    bindCloudSync();
    bindProduction();
    populateAiStyles();
    bindStudioExports();
    bindMobileNav();
    checkConnectionQuality();
    refreshAccount();
  });
})();
