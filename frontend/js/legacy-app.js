    const state = {
      activeCat: 'all',
      search: '',
      page: 1,
      perPage: 24,
      showAll: false,
      favorites: JSON.parse(localStorage.getItem('moinfo_favs') || '[]'),
      history: JSON.parse(localStorage.getItem('moinfo_history') || '[]'),
      gangItems: [],
      settings: JSON.parse(localStorage.getItem('moinfo_settings') || JSON.stringify({
        brandName: 'moinfo',
        provider: 'online-free',
        defaultDpi: '300',
        theme: 'dark'
      })),
      currentTemplate: null,
      uploadedImg: null,
      hasUserUpload: false,
      demoMode: 'logo'
    };

    const $ = (s) => document.querySelector(s);
    const $$ = (s) => document.querySelectorAll(s);

    function showToast(msg) {
      const t = $('#toast');
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(t._t);
      t._t = setTimeout(() => t.classList.remove('show'), 2500);
    }

    function applySettings() {
      document.documentElement.setAttribute('data-theme', state.settings.theme || 'dark');
      $('#brandNameDisplay').textContent = 'moinfo';
      $('#dpiBadge').textContent = state.settings.defaultDpi || '300';
      $('#gangCountBadge').textContent = state.gangItems.length;
    }

    function buildThumbSVG(t) {
      const [c1, c2] = t.colors;
      const e = t.effect;
      let shape = '';
      if (t.type === 'text') {
        shape = `<path d="M24,95 Q160,15 296,95" fill="none" stroke="${c2}" stroke-width="5" opacity="0.65"/>
                 <text x="160" y="78" text-anchor="middle" fill="#fff" font-size="30" font-weight="900" font-family="Cairo,sans-serif">moinfo</text>`;
      } else if (e.includes('car')) {
        shape = `<path d="M55,95 L78,70 L125,52 L202,52 L238,72 L268,82 L268,100 L55,100 Z" fill="#0f172a" stroke="${c2}" stroke-width="2"/>
                 <circle cx="105" cy="100" r="14" fill="${c1}"/><circle cx="222" cy="100" r="14" fill="${c1}"/>`;
      } else if (e === 'halftone' || e === 'risograph' || e === 'pop') {
        shape = `<circle cx="95" cy="52" r="22" fill="${c1}"/><circle cx="160" cy="70" r="30" fill="${c2}" opacity="0.9"/>
                 <circle cx="225" cy="86" r="18" fill="#facc15"/><text x="160" y="78" text-anchor="middle" fill="#07111f" font-size="24" font-weight="900">${t.method.split(' ')[0]}</text>`;
      } else if (e === 'embroidery' || e === 'denim' || e === 'crochet' || e === 'velvet') {
        shape = `<rect x="64" y="28" width="192" height="82" rx="16" fill="${c1}" fill-opacity="0.28" stroke="${c2}" stroke-width="4" stroke-dasharray="7 5"/>
                 <text x="160" y="77" text-anchor="middle" fill="#fff" font-size="20" font-weight="800">${t.tag}</text>`;
      } else {
        shape = `<polygon points="160,22 212,68 188,116 132,116 108,68" fill="${c1}" fill-opacity="0.88" stroke="#fff" stroke-width="2"/>
                 <circle cx="160" cy="70" r="22" fill="${c2}"/>`;
      }
      return `<svg viewBox="0 0 320 136" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="g-${t.id}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${c1}" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#07111f" stop-opacity="0.96"/>
          </linearGradient>
        </defs>
        <rect width="320" height="136" fill="url(#g-${t.id})"/>
        ${shape}
      </svg>`;
    }

    function getFilteredTemplates() {
      const q = state.search.trim().toLowerCase();
      return TEMPLATES.filter((t) => {
        if (state.activeCat === 'fav' && !state.favorites.includes(t.id)) return false;
        if (state.activeCat === 'text' && t.type !== 'text') return false;
        if (!['all','fav','text'].includes(state.activeCat) && t.method !== state.activeCat) return false;
        if (q && !`${t.title} ${t.desc} ${t.method} ${t.tag}`.toLowerCase().includes(q)) return false;
        return true;
      });
    }

    function renderTemplates() {
      const grid = $('#templatesGrid');
      const pg = $('#paginationBar');
      const list = getFilteredTemplates();
      if (!list.length) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">لا توجد قوالب مطابقة للبحث.</div>`;
        pg.innerHTML = '';
        return;
      }
      const totalPages = Math.ceil(list.length / state.perPage);
      if (state.page > totalPages) state.page = 1;
      const slice = state.showAll ? list : list.slice((state.page - 1) * state.perPage, state.page * state.perPage);

      grid.innerHTML = slice.map((t) => {
        const fav = state.favorites.includes(t.id);
        return `
          <article class="template-card">
            <div class="card-thumb">
              ${buildThumbSVG(t)}
              <button class="fav-btn ${fav ? 'active' : ''}" data-fav="${t.id}">${fav ? '★' : '☆'}</button>
              <span class="method-badge">${t.method}</span>
            </div>
            <div class="card-body">
              <h3>${t.title}</h3>
              <p>${t.desc}</p>
              <div class="card-footer">
                <span class="tag-mini">${t.tag}</span>
                <button class="btn btn-primary btn-sm" data-run="${t.id}">▶ تشغيل</button>
              </div>
            </div>
          </article>
        `;
      }).join('');

      grid.querySelectorAll('[data-fav]').forEach((b) => {
        b.onclick = (e) => {
          e.stopPropagation();
          const id = b.dataset.fav;
          state.favorites = state.favorites.includes(id)
            ? state.favorites.filter((x) => x !== id)
            : [...state.favorites, id];
          localStorage.setItem('moinfo_favs', JSON.stringify(state.favorites));
          renderTemplates();
        };
      });
      grid.querySelectorAll('[data-run]').forEach((b) => {
        b.onclick = () => openStudio(b.dataset.run);
      });

      if (list.length <= state.perPage) {
        pg.innerHTML = '';
      } else {
        let btns = '';
        for (let i = 1; i <= totalPages; i++) {
          btns += `<button class="btn btn-sm ${!state.showAll && i === state.page ? 'btn-yellow' : ''}" data-pg="${i}">${i}</button>`;
        }
        btns += `<button class="btn btn-sm ${state.showAll ? 'btn-blue' : ''}" id="toggleShowAllBtn">${state.showAll ? 'تقسيم صفحات' : `عرض الكل (${list.length})`}</button>`;
        pg.innerHTML = btns;
        pg.querySelectorAll('[data-pg]').forEach((b) => {
          b.onclick = () => { state.showAll = false; state.page = Number(b.dataset.pg); renderTemplates(); window.scrollTo({top:180, behavior:'smooth'}); };
        });
        $('#toggleShowAllBtn').onclick = () => { state.showAll = !state.showAll; renderTemplates(); };
      }
    }

    function renderOSS() {
      if ($('#ossGrid')) $('#ossGrid').innerHTML = OSS_RESOURCES.map((r) => `
        <article class="info-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>${r.name}</strong>
            <span class="tag-mini">${r.group}</span>
          </div>
          <p style="font-size:12.8px;color:var(--text-soft);opacity:0.88;flex:1;">${r.desc}</p>
          <a href="${r.url}" target="_blank" rel="noopener noreferrer">↗ فتح الرابط</a>
        </article>
      `).join('');
    }

    function renderHistory() {
      const box = $('#historyContainer');
      if (!state.history.length) {
        box.innerHTML = `<div class="empty-state">لا توجد تصاميم محفوظة بعد.</div>`;
        return;
      }
      box.innerHTML = `<div class="grid-3">${state.history.map((item, i) => `
        <article class="info-card">
          <img src="${item.dataUrl}" alt="${item.title}"/>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${item.title}</strong>
            <span class="tag-mini">${item.method}</span>
          </div>
          <span style="font-size:11.5px;color:var(--text-muted);">${item.date}</span>
          <div style="display:flex;gap:8px;">
            <a class="btn btn-primary btn-sm" style="flex:1;color:#fff;text-decoration:none;" href="${item.dataUrl}" download="moinfo-${item.id}.png">تحميل PNG</a>
            <button class="btn btn-sm btn-danger" data-del="${i}">حذف</button>
          </div>
        </article>
      `).join('')}</div>`;
      box.querySelectorAll('[data-del]').forEach((b) => {
        b.onclick = () => {
          state.history.splice(Number(b.dataset.del), 1);
          localStorage.setItem('moinfo_history', JSON.stringify(state.history));
          renderHistory();
        };
      });
    }

    function openStudio(id) {
      const tpl = TEMPLATES.find((t) => t.id === id);
      if (!tpl) return;
      state.currentTemplate = tpl;
      state.uploadedImg = null;
      state.hasUserUpload = false;
      state.demoMode = tpl.effect.includes('car') ? 'car' : 'logo';
      $('#studioTitle').textContent = tpl.title;
      $('#studioSubtitle').textContent = `${tpl.method} · ${tpl.typeLabel} · ${tpl.tag}`;
      $('#primaryColor').value = tpl.colors[0];
      $('#secondaryColor').value = tpl.colors[1];
      $('#printDpi').value = state.settings.defaultDpi || '300';
      $('#imageInputsBlock').style.display = tpl.type === 'image' ? 'block' : 'none';
      $('#studioModal').classList.add('open');
      renderCanvas();
      updateModeHint();
    }

    function closeStudio() { $('#studioModal').classList.remove('open'); }

    function drawDemoCar(ctx, w, h, color) {
      ctx.save();
      ctx.translate(w/2, h/2 + 24);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-200, 26); ctx.lineTo(-182, -16); ctx.lineTo(-105, -48);
      ctx.lineTo(-35, -86); ctx.lineTo(80, -86); ctx.lineTo(145, -42);
      ctx.lineTo(198, -22); ctx.lineTo(205, 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(-88, -42); ctx.lineTo(-30, -74); ctx.lineTo(70, -74); ctx.lineTo(122, -42); ctx.closePath(); ctx.fill();
      [-120, 120].forEach((wx) => {
        ctx.fillStyle = '#07111f'; ctx.beginPath(); ctx.arc(wx, 28, 35, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(wx, 28, 15, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }

    function drawDemoLogo(ctx, w, h, c1, c2, txt) {
      ctx.save();
      ctx.translate(w/2, h/2);
      const g = ctx.createLinearGradient(-120, -120, 120, 120);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(0, 0, 98, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 40px Cairo, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((txt || 'moinfo').slice(0, 12), 0, 2);
      ctx.restore();
    }

    function renderCanvas() {
      const tpl = state.currentTemplate;
      if (!tpl) return;
      const canvas = $('#studioCanvas');
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      const text = $('#inputText').value.trim() || 'moinfo';
      const subText = $('#inputSubText').value.trim();
      const c1 = $('#primaryColor').value;
      const c2 = $('#secondaryColor').value;
      const intensity = Number($('#effectIntensity').value) / 100;
      const contrast = Number($('#effectContrast').value) / 100;
      const transparent = $('#transparentBg').checked;
      const mirror = $('#mirrorToggle').checked;
      const spotWhite = $('#spotWhiteToggle').checked;
      const bleed = $('#bleedToggle').checked;
      const mockup = $('#mockupMode').value;

      $('#intensityVal').textContent = `${Math.round(intensity * 100)}%`;
      $('#contrastVal').textContent = `${Math.round(contrast * 100)}%`;

      // Offscreen art layer
      const art = document.createElement('canvas');
      art.width = w; art.height = h;
      const ax = art.getContext('2d');

      if (!transparent) {
        if (tpl.effect === 'blueprint') {
          ax.fillStyle = '#0c4a6e'; ax.fillRect(0, 0, w, h);
          ax.strokeStyle = 'rgba(255,255,255,0.16)';
          for (let x = 0; x < w; x += 28) { ax.beginPath(); ax.moveTo(x, 0); ax.lineTo(x, h); ax.stroke(); }
          for (let y = 0; y < h; y += 28) { ax.beginPath(); ax.moveTo(0, y); ax.lineTo(w, y); ax.stroke(); }
        } else if (tpl.effect === 'bw' || tpl.effect.includes('car')) {
          ax.fillStyle = '#ffffff'; ax.fillRect(0, 0, w, h);
        } else if (tpl.effect === 'denim') {
          ax.fillStyle = '#1e3a8a'; ax.fillRect(0, 0, w, h);
          ax.strokeStyle = 'rgba(250,204,21,0.18)';
          for (let i = -h; i < w + h; i += 8) { ax.beginPath(); ax.moveTo(i, 0); ax.lineTo(i - h, h); ax.stroke(); }
        } else {
          const bg = ax.createLinearGradient(0, 0, w, h);
          bg.addColorStop(0, '#07111f');
          bg.addColorStop(0.55, '#0f2947');
          bg.addColorStop(1, c1 + '55');
          ax.fillStyle = bg; ax.fillRect(0, 0, w, h);
        }
      }

      if (state.uploadedImg) {
        const img = state.uploadedImg;
        const sc = Math.min((w * 0.78) / img.width, (h * 0.78) / img.height);
        ax.drawImage(img, (w - img.width * sc) / 2, (h - img.height * sc) / 2, img.width * sc, img.height * sc);
      } else if (tpl.type === 'text') {
        ax.save();
        ax.font = '900 78px Cairo, Tajawal, sans-serif';
        ax.textAlign = 'center'; ax.textBaseline = 'middle';
        const g = ax.createLinearGradient(120, 0, w - 120, h);
        g.addColorStop(0, c1); g.addColorStop(1, c2);
        ax.shadowColor = c1; ax.shadowBlur = 18 * intensity;
        ax.fillStyle = g; ax.fillText(text, w/2, h/2 - 18);
        ax.shadowBlur = 0; ax.lineWidth = 4; ax.strokeStyle = '#ffffff';
        ax.strokeText(text, w/2, h/2 - 18);
        if (subText) {
          ax.font = '700 22px Cairo, sans-serif';
          ax.fillStyle = '#facc15';
          ax.fillText(subText, w/2, h/2 + 64);
        }
        ax.restore();
      } else {
        if (state.demoMode === 'car' || tpl.effect.includes('car')) {
          drawDemoCar(ax, w, h, tpl.effect.includes('car') ? '#07111f' : c1);
        } else {
          drawDemoLogo(ax, w, h, c1, c2, text);
        }
      }

      // Effect overlays
      if (tpl.effect === 'halftone' || tpl.effect === 'pop' || tpl.effect === 'risograph') {
        ax.save();
        ax.fillStyle = `rgba(250,204,21,${0.12 + intensity * 0.16})`;
        const step = Math.max(10, Math.round(22 - intensity * 10));
        for (let y = 8; y < h; y += step) {
          for (let x = 8; x < w; x += step) {
            ax.beginPath(); ax.arc(x, y, 2.6, 0, Math.PI * 2); ax.fill();
          }
        }
        ax.restore();
      } else if (tpl.effect === 'embroidery' || tpl.effect === 'crochet') {
        ax.save();
        ax.strokeStyle = 'rgba(255,255,255,0.22)'; ax.lineWidth = 1.6;
        for (let y = 0; y < h; y += 10) {
          ax.beginPath();
          for (let x = 0; x < w; x += 20) { ax.moveTo(x, y); ax.lineTo(x + 10, y + 6); }
          ax.stroke();
        }
        ax.strokeStyle = '#facc15'; ax.lineWidth = 6; ax.setLineDash([12, 8]);
        ax.strokeRect(24, 24, w - 48, h - 48);
        ax.restore();
      } else if (tpl.effect === 'extract') {
        const id = ax.getImageData(0, 0, w, h); const d = id.data;
        const cut = 185 + (1 - contrast) * 55;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i] > cut && d[i+1] > cut && d[i+2] > cut) d[i+3] = 0;
        }
        ax.putImageData(id, 0, 0);
      } else if (tpl.effect === 'bw' || tpl.effect.includes('car')) {
        const id = ax.getImageData(0, 0, w, h); const d = id.data;
        const th = 70 + contrast * 140;
        for (let i = 0; i < d.length; i += 4) {
          const v = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2];
          if (v < th) { d[i] = 8; d[i+1] = 16; d[i+2] = 32; }
          else if (transparent) d[i+3] = 0;
          else { d[i] = 255; d[i+1] = 255; d[i+2] = 255; }
        }
        ax.putImageData(id, 0, 0);
      }

      // Spot white channel preview
      if (spotWhite) {
        const id = ax.getImageData(0, 0, w, h); const d = id.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i+3] > 25) { d[i] = 248; d[i+1] = 250; d[i+2] = 252; }
        }
        ax.putImageData(id, 0, 0);
      }

      ctx.clearRect(0, 0, w, h);

      // Optional product mockup
      if (mockup === 'tshirt') {
        ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.moveTo(140, 40); ctx.lineTo(240, 40); ctx.lineTo(320, 75); ctx.lineTo(400, 40);
        ctx.lineTo(500, 40); ctx.lineTo(560, 130); ctx.lineTo(490, 165); ctx.lineTo(465, 115);
        ctx.lineTo(465, 415); ctx.lineTo(175, 415); ctx.lineTo(175, 115); ctx.lineTo(150, 165); ctx.lineTo(80, 130);
        ctx.closePath(); ctx.fill();
        ctx.save();
        if (mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
        ctx.drawImage(art, 210, 115, 220, 160);
        ctx.restore();
      } else if (mockup === 'mug') {
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(180, 80, 260, 280);
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 22;
        ctx.beginPath(); ctx.arc(445, 220, 56, -Math.PI/2, Math.PI/2); ctx.stroke();
        ctx.save();
        if (mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
        ctx.drawImage(art, 205, 120, 210, 185);
        ctx.restore();
      } else if (mockup === 'poster') {
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#07111f'; ctx.fillRect(145, 25, 350, 390);
        ctx.save();
        if (mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
        ctx.drawImage(art, 165, 45, 310, 350);
        ctx.restore();
      } else {
        ctx.save();
        if (mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
        ctx.drawImage(art, 0, 0);
        ctx.restore();
      }

      // Bleed & safe zone
      if (bleed) {
        ctx.save();
        ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
        ctx.strokeRect(18, 18, w - 36, h - 36);
        ctx.strokeStyle = '#0ea5e9'; ctx.setLineDash([4, 4]);
        ctx.strokeRect(36, 36, w - 72, h - 72);
        ctx.restore();
      }

      const sz = getStudioSizeMm();
      const sizeLabel = `${(sz.wMm / 10).toFixed(1)}×${(sz.hMm / 10).toFixed(1)} سم`;
      const chokePx = Number($('#whiteChoke')?.value || 1);
      if ($('#chokeVal')) $('#chokeVal').textContent = `${chokePx} px`;
      const layerTxt = $('#layerStack')?.selectedOptions?.[0]?.text || 'CMYK + W';
      if ($('#pressSpecCard')) {
        const specText = tpl.method === 'DTF'
          ? '🌡️ DTF: 150–160°C · 12–15ث · ضغط متوسط · سحب بارد/دافئ · White Choke: ' + chokePx + 'px'
          : tpl.method === 'UV DTF'
          ? '💎 UV DTF: لصق بارد بالضغط (بدون مكبس) · نظف السطح بالكحول · طبقة: ' + layerTxt
          : '🔥 سبليميشن: 180–205°C · 30–60ث · بوليستر ≥ 65% · رطوبة ورق 40–60% · تفعيل ICC';
        $('#pressSpecCard').textContent = specText;
      }
      $('#previewMeta').innerHTML = `
        <span>التقنية: <strong>${tpl.method}</strong></span>
        <span>${sizeLabel} · ${sz.dpi} DPI (${sz.wPx}×${sz.hPx} px)</span>
        <span>${mirror ? 'مرآة ✓' : ''} ${spotWhite ? 'قناة أبيض ✓' : ''} ${bleed ? 'هوامش ✓' : ''}</span>
      `;
      $('#aiPromptOutput').textContent = tpl.promptEn.replaceAll('{TEXT}', text) + `, target ${sizeLabel}, ${sz.dpi} DPI`;
    }

    function drawGangSheet() {
      const canvas = $('#gangCanvas');
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      const gap = Number($('#gangGap').value);
      $('#gangGapVal').textContent = `${gap} px`;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(14,165,233,0.06)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.setLineDash([10, 6]);
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.setLineDash([]);

      let x = gap, y = gap, rowH = 0, usedArea = 0;
      const itemW = 180, itemH = 124;
      const rep = Number($('#gangRepeat')?.value || 1);
      const showMarks = $('#gangMarks')?.checked;
      if (showMarks) {
        ctx.save(); ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 2;
        [[14,14],[w-14,14],[14,h-14],[w-14,h-14]].forEach(([mx,my]) => {
          ctx.beginPath(); ctx.moveTo(mx-8,my); ctx.lineTo(mx+8,my); ctx.moveTo(mx,my-8); ctx.lineTo(mx,my+8); ctx.stroke();
        });
        ctx.restore();
      }
      const expanded = [];
      state.gangItems.forEach((it) => { for (let k=0;k<rep;k++) expanded.push(it); });
      expanded.forEach((it) => {
        if (x + itemW + gap > w) { x = gap; y += rowH + gap; rowH = 0; }
        if (y + itemH + gap <= h) {
          const img = new Image();
          img.onload = () => { ctx.drawImage(img, x, y, itemW, itemH); };
          img.src = it.dataUrl;
          ctx.strokeStyle = 'rgba(249,115,22,0.7)';
          ctx.strokeRect(x, y, itemW, itemH);
          usedArea += itemW * itemH;
        }
        x += itemW + gap;
        rowH = Math.max(rowH, itemH);
      });
      const pct = Math.min(100, Math.round((usedArea / (w * h)) * 100));
      $('#gangStats').textContent = `نسبة استغلال اللوحة: ${pct}% (${state.gangItems.length} عناصر)`;
      $('#gangItemsInfo').textContent = `${state.gangItems.length} عناصر`;
      $('#gangCountBadge').textContent = state.gangItems.length;
    }


    // === Helper: Compute Physical Size (mm) & Pixel Dimensions ===
    function getStudioSizeMm() {
      const val = $('#printSize').value;
      const dpi = Math.max(36, Math.min(2400, Number($('#printDpi').value) || 300));
      let wMm = 300, hMm = 400;
      if (val === 'custom') {
        const cw = Math.max(1, Number($('#customW').value) || 30);
        const ch = Math.max(1, Number($('#customH').value) || 40);
        const unit = $('#customUnit').value;
        if (unit === 'cm') { wMm = cw * 10; hMm = ch * 10; }
        else if (unit === 'mm') { wMm = cw; hMm = ch; }
        else { wMm = (cw / dpi) * 25.4; hMm = (ch / dpi) * 25.4; }
      } else {
        const m = val.match(/^(\d+)x(\d+)mm$/);
        if (m) { wMm = Number(m[1]); hMm = Number(m[2]); }
      }
      const wPx = Math.round((wMm / 25.4) * dpi);
      const hPx = Math.round((hMm / 25.4) * dpi);
      return { wMm, hMm, dpi, wPx, hPx };
    }

    // === Pure-JS Zero-Dependency Real PDF 1.4 Exporter (exact mm dimensions) ===
    function downloadCanvasAsPDF(canvas, wMm, hMm, filename) {
      const wPt = +(wMm * 72 / 25.4).toFixed(2);
      const hPt = +(hMm * 72 / 25.4).toFixed(2);
      // Convert canvas to JPEG with white backdrop for universal PDF compatibility
      const tmp = document.createElement('canvas');
      tmp.width = canvas.width; tmp.height = canvas.height;
      const tx = tmp.getContext('2d');
      tx.fillStyle = '#ffffff'; tx.fillRect(0, 0, tmp.width, tmp.height);
      tx.drawImage(canvas, 0, 0);
      const jpegDataUrl = tmp.toDataURL('image/jpeg', 0.94);
      const binStr = atob(jpegDataUrl.split(',')[1]);
      const imgBytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) imgBytes[i] = binStr.charCodeAt(i);

      const enc = new TextEncoder();
      const parts = [];
      let offset = 0;
      const offsets = [0];
      const pushStr = (s) => { const b = enc.encode(s); parts.push(b); offset += b.length; };
      const pushBin = (u) => { parts.push(u); offset += u.length; };

      pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

      offsets.push(offset);
      pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

      offsets.push(offset);
      pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

      offsets.push(offset);
      pushStr(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);

      offsets.push(offset);
      pushStr(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${tmp.width} /Height ${tmp.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`);
      pushBin(imgBytes);
      pushStr('\nendstream\nendobj\n');

      const contentStream = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`;
      offsets.push(offset);
      pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

      offsets.push(offset);
      pushStr('6 0 obj\n<< /Producer (moinfo AI Studio) /Author (moinfo) >>\nendobj\n');

      const xrefStart = offset;
      pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
      for (let i = 1; i < offsets.length; i++) {
        pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
      }
      pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

      const blob = new Blob(parts, { type: 'application/pdf' });
      const a = document.createElement('a');
      a.download = filename;
      a.href = URL.createObjectURL(blob);
      a.click();
    }

    // === EPS Wrapper Exporter (opens in Illustrator / CorelDRAW) ===
    function downloadCanvasAsEPS(canvas, wMm, hMm, filename) {
      const wPt = +(wMm * 72 / 25.4).toFixed(2);
      const hPt = +(hMm * 72 / 25.4).toFixed(2);
      const tmp = document.createElement('canvas');
      tmp.width = Math.min(480, canvas.width);
      tmp.height = Math.round(tmp.width * (canvas.height / canvas.width));
      const tx = tmp.getContext('2d');
      tx.fillStyle = '#ffffff'; tx.fillRect(0, 0, tmp.width, tmp.height);
      tx.drawImage(canvas, 0, 0, tmp.width, tmp.height);
      const d = tx.getImageData(0, 0, tmp.width, tmp.height).data;
      let hex = '';
      for (let i = 0; i < d.length; i += 4) {
        hex += d[i].toString(16).padStart(2,'0') + d[i+1].toString(16).padStart(2,'0') + d[i+2].toString(16).padStart(2,'0');
        if (((i / 4) + 1) % 16 === 0) hex += '\n';
      }
      const eps = `%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 ${Math.ceil(wPt)} ${Math.ceil(hPt)}\n%%HiResBoundingBox: 0 0 ${wPt} ${hPt}\n%%Creator: moinfo AI Studio\n%%EndComments\ngsave\n${wPt} ${hPt} scale\n${tmp.width} ${tmp.height} 8 [${tmp.width} 0 0 -${tmp.height} 0 ${tmp.height}]\n{currentfile 3 string readhexstring pop} false 3 colorimage\n${hex}\ngrestore\n%%EOF\n`;
      const a = document.createElement('a');
      a.download = filename;
      a.href = URL.createObjectURL(new Blob([eps], { type: 'application/postscript' }));
      a.click();
    }

    // === Paper Cup Conical Dieline Engine (4oz / 7oz / 8oz / 12oz / 16oz) ===
    const CUP_SPECS = {
      '4oz':  { label: '4oz إسبريسو', topD: 62, botD: 45, height: 60 },
      '7oz':  { label: '7oz شاي',      topD: 73, botD: 52, height: 80 },
      '8oz':  { label: '8oz قهوة وسط', topD: 80, botD: 56, height: 92 },
      '12oz': { label: '12oz كبير',    topD: 90, botD: 60, height: 112 },
      '16oz': { label: '16oz عائلي',   topD: 90, botD: 62, height: 137 },
    };
    let cupUploadedImg = null;

    function getCupGeometry(key) {
      const s = CUP_SPECS[key] || CUP_SPECS['8oz'];
      const rTop = s.topD / 2, rBot = s.botD / 2, h = s.height;
      const slant = Math.sqrt(Math.pow(rTop - rBot, 2) + h * h);
      const R = (slant * rTop) / Math.max(0.1, (rTop - rBot)); // outer arc radius (mm)
      const r = R - slant;                                      // inner arc radius (mm)
      const theta = (2 * Math.PI * rTop) / R;                   // arc angle (rad)
      const spanW = 2 * R * Math.sin(theta / 2) + 20;
      const spanH = R - r * Math.cos(theta / 2) + 20;
      return { ...s, slant, R, r, theta, spanW, spanH };
    }

    function drawCupCanvas() {
      const canvas = $('#cupCanvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      const geo = getCupGeometry($('#cupSizeSelect').value);
      const bg = $('#cupBgColor').value;
      const scalePct = Number($('#cupScale').value) / 100;
      const offX = Number($('#cupOffX').value);
      const offY = Number($('#cupOffY').value);
      const showCut = $('#cupShowCut').checked;
      const showGlue = $('#cupShowGlue').checked;
      const showBleed = $('#cupShowBleed').checked;
      const repeat = $('#cupRepeat').checked;

      $('#cupScaleVal').textContent = `${Math.round(scalePct * 100)}%`;
      $('#cupOffXVal').textContent = offX;
      $('#cupOffYVal').textContent = offY;

      ctx.clearRect(0, 0, w, h);

      // Fit cone arc into canvas
      const pxPerMm = Math.min((w - 70) / geo.spanW, (h - 70) / geo.spanH);
      const cx = w / 2;
      const topY = (h - geo.spanH * pxPerMm) / 2;
      const apexY = topY + geo.R * pxPerMm;
      const Rpx = geo.R * pxPerMm;
      const rpx = geo.r * pxPerMm;
      const startA = -Math.PI / 2 - geo.theta / 2;
      const endA = -Math.PI / 2 + geo.theta / 2;

      const buildFanPath = (radOuter, radInner, padA = 0) => {
        ctx.beginPath();
        ctx.arc(cx, apexY, radOuter, startA - padA, endA + padA, false);
        ctx.arc(cx, apexY, radInner, endA + padA, startA - padA, true);
        ctx.closePath();
      };

      // Bleed zone
      if (showBleed) {
        ctx.save();
        buildFanPath(Rpx + 3 * pxPerMm, Math.max(4, rpx - 3 * pxPerMm), 0.02);
        ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
        ctx.fill();
        ctx.strokeStyle = '#f97316'; ctx.lineWidth = 1.6; ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.restore();
      }

      // Glue flap
      if (showGlue) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, apexY, Rpx, endA, endA + 0.055, false);
        ctx.arc(cx, apexY, rpx, endA + 0.055, endA, true);
        ctx.closePath();
        ctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.restore();
      }

      // Clipped artwork inside cup fan
      ctx.save();
      buildFanPath(Rpx, rpx, 0);
      ctx.clip();
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const midR = (Rpx + rpx) / 2;
      const midY = apexY - midR;
      if (cupUploadedImg) {
        // True Conical Polar Arc Warping: maps uploaded image edge-to-edge along the curved cup fan
        const drawWarpedStrip = (img, aStart, aEnd, rIn, rOut, slices) => {
          const srcW = img.naturalWidth || img.width;
          const srcH = img.naturalHeight || img.height;
          const spanA = aEnd - aStart;
          const stepA = spanA / slices;
          const rMid = (rIn + rOut) / 2;
          const radialH = (rOut - rIn) * scalePct;
          const yTop = -rMid - radialH / 2 + offY;
          const xShiftA = (offX / Math.max(1, rMid));
          for (let i = 0; i < slices; i++) {
            const u0 = i / slices;
            const sx = u0 * srcW;
            const sw = Math.max(1, srcW / slices);
            const ang = aStart + (i + 0.5) * stepA + xShiftA;
            const stripW = Math.max(1.5, Math.abs(stepA) * rOut + 1.4);
            ctx.save();
            ctx.translate(cx, apexY);
            ctx.rotate(ang + Math.PI / 2);
            ctx.drawImage(img, sx, 0, sw, srcH, -stripW / 2, yTop, stripW, radialH);
            ctx.restore();
          }
        };

        const bleedPadA = showBleed ? 0.02 : 0;
        const rInWarp = showBleed ? Math.max(4, rpx - 3 * pxPerMm) : rpx;
        const rOutWarp = showBleed ? Rpx + 3 * pxPerMm : Rpx;
        if (repeat) {
          const segCount = 3;
          const segA = (geo.theta + bleedPadA * 2) / segCount;
          for (let k = 0; k < segCount; k++) {
            const a0 = startA - bleedPadA + k * segA;
            drawWarpedStrip(cupUploadedImg, a0, a0 + segA, rInWarp, rOutWarp, 70);
          }
        } else {
          drawWarpedStrip(cupUploadedImg, startA - bleedPadA, endA + bleedPadA, rInWarp, rOutWarp, 180);
        }
      } else {
        // Default moinfo cup demo graphic
        const g = ctx.createLinearGradient(cx - 220, midY - 60, cx + 220, midY + 60);
        g.addColorStop(0, '#f97316'); g.addColorStop(0.5, '#facc15'); g.addColorStop(1, '#0ea5e9');
        ctx.fillStyle = g;
        ctx.font = `900 ${Math.round(52 * scalePct)}px Cairo, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('moinfo', cx + offX, midY + offY);
        ctx.fillStyle = '#07111f';
        ctx.font = `700 ${Math.round(18 * scalePct)}px Cairo, sans-serif`;
        ctx.fillText(geo.label, cx + offX, midY + offY + 38 * scalePct);
      }
      ctx.restore();

      // Cut contour line
      if (showCut) {
        ctx.save();
        buildFanPath(Rpx, rpx, 0);
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      $('#cupMeta').innerHTML = `
        <span>المقاس: <strong>${geo.label}</strong></span>
        <span>القطر: ${(geo.spanW).toFixed(1)} × ${(geo.spanH).toFixed(1)} مم</span>
        <span>R=${geo.R.toFixed(1)} مم · زاوية=${(geo.theta * 180 / Math.PI).toFixed(1)}°</span>
        <span>الدقة: ${$('#cupDpiInput').value || 300} DPI</span>
      `;
    }

    function downloadCupSVG() {
      const geo = getCupGeometry($('#cupSizeSelect').value);
      const canvas = $('#cupCanvas');
      const pngData = canvas.toDataURL('image/png');
      const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${geo.spanW.toFixed(2)}mm" height="${geo.spanH.toFixed(2)}mm" viewBox="0 0 ${canvas.width} ${canvas.height}">
  <title>moinfo Paper Cup Dieline - ${geo.label}</title>
  <image href="${pngData}" width="${canvas.width}" height="${canvas.height}"/>
</svg>`;
      const a = document.createElement('a');
      a.download = `moinfo-cup-${$('#cupSizeSelect').value}.svg`;
      a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      a.click();
      showToast('تم تصدير باترون الكوب SVG بمقاس 1:1 ✓');
    }

    // Wire new Cup controls
    ['cupSizeSelect','cupBgColor','cupDpiInput','cupScale','cupOffX','cupOffY','cupShowCut','cupShowGlue','cupShowBleed','cupRepeat'].forEach((id) => {
      const el = $(`#${id}`);
      if (el) { el.addEventListener('input', drawCupCanvas); el.addEventListener('change', drawCupCanvas); }
    });
    if ($('#cupImageUpload')) {
      $('#cupImageUpload').onchange = (e) => {
        const f = e.target.files[0]; if (!f) return;
        const r = new FileReader();
        r.onload = (ev) => {
          const im = new Image();
          im.onload = () => { cupUploadedImg = im; drawCupCanvas(); showToast('تم وضع الصورة داخل قالب الكوب'); };
          im.src = ev.target.result;
        };
        r.readAsDataURL(f);
      };
    }
    if ($('#cupDownloadSvgBtn')) $('#cupDownloadSvgBtn').onclick = downloadCupSVG;
    if ($('#cupDownloadPngBtn')) $('#cupDownloadPngBtn').onclick = () => {
      const a = document.createElement('a');
      a.download = `moinfo-cup-${$('#cupSizeSelect').value}.png`;
      a.href = $('#cupCanvas').toDataURL('image/png');
      a.click();
      showToast('تم تحميل قالب الكوب PNG');
    };
    if ($('#cupDownloadPdfBtn')) $('#cupDownloadPdfBtn').onclick = () => {
      const geo = getCupGeometry($('#cupSizeSelect').value);
      downloadCanvasAsPDF($('#cupCanvas'), geo.spanW, geo.spanH, `moinfo-cup-${$('#cupSizeSelect').value}.pdf`);
      showToast('تم حفظ باترون الكوب PDF بمقاس حقيقي ✓');
    };
    if ($('#cupDownloadEpsBtn')) $('#cupDownloadEpsBtn').onclick = () => {
      const geo = getCupGeometry($('#cupSizeSelect').value);
      downloadCanvasAsEPS($('#cupCanvas'), geo.spanW, geo.spanH, `moinfo-cup-${$('#cupSizeSelect').value}.eps`);
      showToast('تم تصدير EPS لبرامج Illustrator / CorelDRAW ✓');
    };


    // === Smart Commerce Lab (24 Original Arabic Skills) ===
    const COMM_SKILLS = [
      { id: 'c01', cat: 'ecom', ico: '🛍️', name: 'صورة منتج خلفية بيضاء', aspect: '1:1', whiteBg: true, badge: 'جديد', desc: 'إخراج نقي مطابق لمعايير المتاجر الكبرى.', prompt: 'Clean studio ecommerce product photo on pure white background, soft natural drop shadow, crisp focus, high commercial clarity' },
      { id: 'c02', cat: 'ecom', ico: '📦', name: 'باقة صور متجر متكاملة', aspect: '1:1', whiteBg: false, badge: 'باقة', desc: 'غلاف موحّد لعرض عدة زوايا وتفاصيل المنتج.', prompt: 'Cohesive ecommerce product gallery set with studio podium, clean Arabic-friendly layout margin, vibrant orange and blue accents' },
      { id: 'c03', cat: 'ecom', ico: '🏷️', name: 'بطاقة عروض وتخفيضات', aspect: '1:1', whiteBg: false, badge: 'خصم 30%', desc: 'تصميم ترويجي جريء يبرز نسبة الخصم والسعر.', prompt: 'Bold promotional sale card graphic, high-contrast orange yellow and blue energy, clear central space for product' },
      { id: 'c04', cat: 'ecom', ico: '🧩', name: 'تجميع عدة منتجات', aspect: '4:5', whiteBg: true, badge: 'مجموعة', desc: 'دمج أكثر من قطعة داخل إطار متناسق واحد.', prompt: 'Multi-item product bundle flatlay composition, crisp lighting, balanced shadows, isolated commercial hero shot' },
      { id: 'c05', cat: 'ecom', ico: '🎨', name: 'تعدد درجات المنتج (SKU)', aspect: '1:1', whiteBg: true, badge: 'خيارات', desc: 'عرض الدرجات اللونية والمقاسات المتوفرة بوضوح.', prompt: 'Product SKU color variations lined up neatly in a clean commercial studio grid, unified lighting' },
      { id: 'c06', cat: 'ecom', ico: '📋', name: 'بطاقة تفاصيل ومزايا A+', aspect: '16:9', whiteBg: false, badge: 'مزايا', desc: 'شريحة عرض توضح مواصفات المنتج للمشتري.', prompt: 'Modern A+ ecommerce feature infographic banner, clean icon grid space, crisp blue and amber accents' },

      { id: 'c07', cat: 'pod', ico: '👕', name: 'محاكاة قميص ثلاثي الأبعاد', aspect: '4:5', whiteBg: false, badge: '3D', desc: 'تحويل تصميم مسطح إلى عرض واقعي على قميص.', prompt: 'Realistic 3D streetwear t-shirt mockup, soft studio lighting, crisp fabric folds, clean background' },
      { id: 'c08', cat: 'pod', ico: '🧵', name: 'استخراج نقشة وتنعيمها', aspect: '1:1', whiteBg: true, badge: 'عزل', desc: 'تجهيز النقشات وإعادتها بشكل مسطح جاهز للاستخدام.', prompt: 'Extracted flat vector-clean textile pattern design, straightened geometry, isolated on white' },
      { id: 'c09', cat: 'pod', ico: '🧣', name: 'تنوع خامات وأقمشة', aspect: '1:1', whiteBg: false, badge: 'خامات', desc: 'تجربة التصميم على قطن، دنيم، ومخمل.', prompt: 'Textile swatch material preview showing realistic weave textures with crisp centered graphic' },
      { id: 'c10', cat: 'pod', ico: '✂️', name: 'تنظيف وعزل قطعة ملابس', aspect: '4:5', whiteBg: true, badge: 'صافي', desc: 'إبراز القطعة وحدها وإزالة الخلفية المشتتة.', prompt: 'Clean ghost mannequin apparel cutout isolated on pure white background, sharp edges' },

      { id: 'c11', cat: 'brand', ico: '✨', name: 'مولّد شعارات نصية', aspect: '1:1', whiteBg: false, badge: 'شعار', desc: 'تكوين علامة نصية متوازنة قابلة للتطوير.', prompt: 'Minimalist modern brand logo wordmark, balanced geometric typography, sharp scalable look' },
      { id: 'c12', cat: 'brand', ico: '🎁', name: 'تصميم علبة وتغليف', aspect: '4:5', whiteBg: false, badge: 'تغليف', desc: 'واجهة تغليف منتج متناسقة مع الهوية.', prompt: 'Premium minimalist product packaging box mockup, studio lighting, crisp typography zone' },
      { id: 'c13', cat: 'brand', ico: '🪪', name: 'بطاقة تعريف وموظف', aspect: '16:9', whiteBg: false, badge: 'هوية', desc: 'تصميم رسمي أنيق للبطاقات التعريفية.', prompt: 'Clean corporate ID badge and business card design layout, blue orange geometric accent' },
      { id: 'c14', cat: 'brand', ico: '📘', name: 'دليل هوية مختصر', aspect: '16:9', whiteBg: false, badge: 'دليل', desc: 'صفحة تجمع درجات الهوية والخطوط الأساسية.', prompt: 'Modern brand guideline overview slide showing color swatches, grid and typography specimens' },

      { id: 'c15', cat: 'poster', ico: '📣', name: 'بوستر حملة موسمية', aspect: 'A4', whiteBg: false, badge: 'حملة', desc: 'بوستر إعلاني بارز للمواسم والأعياد والافتتاح.', prompt: 'High-impact seasonal campaign poster layout, dynamic diagonal shapes, bold headline space' },
      { id: 'c16', cat: 'poster', ico: '🎟️', name: 'إعلان فعالية ودعوة', aspect: 'A4', whiteBg: false, badge: 'فعالية', desc: 'بطاقة دعوة منظمة بالتاريخ والمكان والشعار.', prompt: 'Modern event announcement flyer with clear hierarchy for date, venue, and focal emblem' },
      { id: 'c17', cat: 'poster', ico: '📐', name: 'مواءمة مقاس المنصات', aspect: '16:9', whiteBg: false, badge: 'تحجيم', desc: 'إعادة ضبط التصميم لجميع المقاسات دون قص مهم.', prompt: 'Adaptive multi-platform banner layout keeping main subject centered in safe zone' },
      { id: 'c18', cat: 'poster', ico: '🌟', name: 'ترقية بوستر قديم', aspect: '4:5', whiteBg: false, badge: 'ترقية', desc: 'تحسين التباين والإضاءة وتنظيم العناصر.', prompt: 'Refreshed modern advertising poster upgrade with enhanced contrast and balanced visual hierarchy' },

      { id: 'c19', cat: 'social', ico: '📱', name: 'غلاف ريلز / تيك توك', aspect: '9:16', whiteBg: false, badge: 'فيديو', desc: 'غلاف طولي جاذب للانتباه يرفع نسبة النقر.', prompt: 'Vertical 9:16 high-CTR social video cover layout, bold title area, energetic blue orange glow' },
      { id: 'c20', cat: 'social', ico: '🗂️', name: 'بطاقة كاروسيل تعليمي', aspect: '4:5', whiteBg: false, badge: 'محتوى', desc: 'شريحة معرفية واضحة ومرتبة للقراءة السريعة.', prompt: 'Clean educational carousel slide design with generous whitespace and clear headline emphasis' },
      { id: 'c21', cat: 'social', ico: '🎯', name: 'إعلان مباشر للتحويل', aspect: '1:1', whiteBg: false, badge: 'مبيعات', desc: 'تركيز واضح على الميزة الأساسية وزر الطلب.', prompt: 'Direct-response social ad layout, strong product spotlight and prominent call-to-action pill' },
      { id: 'c22', cat: 'social', ico: '💡', name: 'خطة منشورات سريعة', aspect: '16:9', whiteBg: false, badge: 'خطة', desc: 'تنظيم أفكار العنوان والوصف والدعوة للإجراء.', prompt: 'Clean social content campaign planning board with balanced visual rhythm' },

      { id: 'c23', cat: 'image', ico: '🧼', name: 'تفريغ خلفية فوري', aspect: '1:1', whiteBg: true, badge: 'عزل', desc: 'إزالة الخلفية الزائدة وتجهيز العنصر للدمج.', prompt: 'Isolated crisp foreground cutout with clean edges, zero background clutter' },
      { id: 'c24', cat: 'image', ico: '🖼️', name: 'تحسين وضوح وتباين', aspect: '16:9', whiteBg: false, badge: 'HD', desc: 'رفع وضوح الصورة وتوازن الإضاءة للعرض والنشر.', prompt: 'Enhanced crisp HD commercial photo restoration with balanced highlights and clean shadows' },
    ];

    let commCat = 'all';
    let commSelected = COMM_SKILLS[2];
    let commUploadedImg = null;

    function renderCommSkills() {
      const grid = $('#commSkillsGrid');
      if (!grid) return;
      const list = COMM_SKILLS.filter((s) => commCat === 'all' || s.cat === commCat);
      grid.innerHTML = list.map((s) => `
        <article class="skill-card ${commSelected && commSelected.id === s.id ? 'active' : ''}" data-cskill="${s.id}">
          <div class="skill-top">
            <span class="skill-ico">${s.ico}</span>
            <span class="tag-mini">${s.aspect}</span>
          </div>
          <h4>${s.name}</h4>
          <p>${s.desc}</p>
        </article>
      `).join('');
      grid.querySelectorAll('[data-cskill]').forEach((el) => {
        el.onclick = () => {
          const sk = COMM_SKILLS.find((x) => x.id === el.dataset.cskill);
          if (!sk) return;
          commSelected = sk;
          $('#commActiveTitle').textContent = `${sk.ico} ${sk.name}`;
          $('#commActiveDesc').textContent = sk.desc;
          $('#commAspect').value = sk.aspect;
          $('#commWhiteBg').checked = !!sk.whiteBg;
          $('#commBadge').value = sk.badge;
          renderCommSkills();
          drawCommCanvas();
        };
      });
    }

    function drawCommCanvas() {
      const canvas = $('#commCanvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const aspect = $('#commAspect').value;
      const dims = {
        '1:1':  [520, 520, 210, 210],
        '4:5':  [440, 550, 210, 262],
        '9:16': [330, 586, 108, 192],
        '16:9': [760, 428, 320, 180],
        'A4':   [420, 594, 210, 297],
      }[aspect] || [520, 520, 210, 210];
      canvas.width = dims[0];
      canvas.height = dims[1];
      const w = canvas.width, h = canvas.height;
      const whiteBg = $('#commWhiteBg').checked;
      const goldFrame = $('#commGoldFrame').checked;
      const headline = $('#commHeadline').value.trim() || 'عرض خاص';
      const subline = $('#commSubline').value.trim();
      const badge = $('#commBadge').value.trim();
      const cta = $('#commCta').value.trim();

      if (whiteBg) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      } else {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#07111f');
        bg.addColorStop(0.6, '#102a4e');
        bg.addColorStop(1, '#f97316');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
        ctx.beginPath(); ctx.arc(w * 0.85, h * 0.18, Math.min(w, h) * 0.28, 0, Math.PI * 2); ctx.fill();
      }

      if (goldFrame) {
        ctx.strokeStyle = whiteBg ? '#f97316' : '#facc15';
        ctx.lineWidth = 4;
        ctx.strokeRect(16, 16, w - 32, h - 32);
      }

      // Badge pill
      if (badge) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.roundRect(w - 150, 34, 118, 38, 19);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 18px Cairo, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(badge, w - 91, 54);
      }

      // Product image or stylish emblem
      const imgY = h * 0.34;
      if (commUploadedImg) {
        const maxW = w * 0.52, maxH = h * 0.34;
        const sc = Math.min(maxW / commUploadedImg.width, maxH / commUploadedImg.height);
        const iw = commUploadedImg.width * sc, ih = commUploadedImg.height * sc;
        ctx.drawImage(commUploadedImg, (w - iw) / 2, imgY - ih / 2, iw, ih);
      } else {
        const g = ctx.createLinearGradient(w/2 - 70, imgY - 70, w/2 + 70, imgY + 70);
        g.addColorStop(0, '#0ea5e9'); g.addColorStop(1, '#facc15');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(w/2, imgY, Math.min(w, h) * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#07111f';
        ctx.font = '900 32px Cairo, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(commSelected ? commSelected.ico : '🛍️', w/2, imgY + 2);
      }

      // Copy text
      ctx.textAlign = 'center';
      ctx.fillStyle = whiteBg ? '#07111f' : '#ffffff';
      ctx.font = `900 ${Math.max(22, Math.round(w * 0.068))}px Cairo, sans-serif`;
      ctx.fillText(headline.slice(0, 28), w / 2, h * 0.64);
      if (subline) {
        ctx.fillStyle = whiteBg ? '#334155' : '#bae6fd';
        ctx.font = `600 ${Math.max(14, Math.round(w * 0.032))}px Cairo, sans-serif`;
        ctx.fillText(subline.slice(0, 46), w / 2, h * 0.72);
      }

      // CTA Button
      if (cta) {
        const bw = Math.min(240, w * 0.56), bh = 46;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.roundRect((w - bw) / 2, h * 0.80, bw, bh, 23);
        ctx.fill();
        ctx.fillStyle = '#07111f';
        ctx.font = '900 20px Cairo, sans-serif';
        ctx.fillText(cta, w / 2, h * 0.80 + bh / 2 + 1);
      }

      // Brand watermark footer
      ctx.fillStyle = whiteBg ? '#64748b' : 'rgba(255,255,255,0.65)';
      ctx.font = '700 13px Cairo, sans-serif';
      ctx.fillText('moinfo', w / 2, h - 26);

      $('#commMeta').innerHTML = `<span>المهارة: <strong>${commSelected.name}</strong></span><span>المقاس: ${aspect} (${dims[2]}×${dims[3]} مم مرجعي)</span>`;
      $('#commPromptOut').textContent = `${commSelected.prompt}, Arabic commercial concept: "${headline}", ratio ${aspect}, cohesive palette orange #f97316, yellow #facc15, blue #0ea5e9`;
    }

    function analyzeBrief() {
      const q = ($('#commBriefInput').value || '').trim();
      if (!q) { showToast('اكتب فكرة الحملة أو المنتج أولاً'); return; }
      let picked = COMM_SKILLS[2];
      if (/قميص|تيشيرت|ملابس|قماش|نقش/.test(q)) picked = COMM_SKILLS[6];
      else if (/شعار|لوجو|هوية|بطاقة/.test(q)) picked = COMM_SKILLS[10];
      else if (/ريلز|تيك|ستوري|فيديو/.test(q)) picked = COMM_SKILLS[18];
      else if (/بوستر|فعالية|دعوة|معرض/.test(q)) picked = COMM_SKILLS[14];
      else if (/خلفية|عزل|وضوح|تفريغ/.test(q)) picked = COMM_SKILLS[22];
      else if (/علبة|تغليف|بوكس/.test(q)) picked = COMM_SKILLS[11];
      commSelected = picked;
      $('#commHeadline').value = q.slice(0, 32);
      $('#commAspect').value = picked.aspect;
      $('#commWhiteBg').checked = !!picked.whiteBg;
      $('#commBadge').value = picked.badge;
      $('#commActiveTitle').textContent = `${picked.ico} ${picked.name}`;
      $('#commActiveDesc').textContent = picked.desc;
      $('#commBriefResult').textContent = `✓ الاقتراح الأفضل: مهارة «${picked.name}» بمقاس ${picked.aspect} — جرى تطبيقها على اللوحة أدناه.`;
      renderCommSkills();
      drawCommCanvas();
    }

    if ($('#commFilterChips')) {
      $('#commFilterChips').querySelectorAll('.chip').forEach((ch) => {
        ch.onclick = () => {
          $('#commFilterChips').querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
          ch.classList.add('active');
          commCat = ch.dataset.ccat;
          renderCommSkills();
        };
      });
    }
    if ($('#commAnalyzeBtn')) $('#commAnalyzeBtn').onclick = analyzeBrief;
    ['commAspect','commHeadline','commSubline','commBadge','commCta','commWhiteBg','commGoldFrame'].forEach((id) => {
      const el = $(`#${id}`);
      if (el) { el.addEventListener('input', drawCommCanvas); el.addEventListener('change', drawCommCanvas); }
    });
    if ($('#commImageUpload')) {
      $('#commImageUpload').onchange = (e) => {
        const f = e.target.files[0]; if (!f) return;
        const r = new FileReader();
        r.onload = (ev) => {
          const im = new Image();
          im.onload = () => { commUploadedImg = im; drawCommCanvas(); showToast('تم رفع صورة المنتج ✓'); };
          im.src = ev.target.result;
        };
        r.readAsDataURL(f);
      };
    }
    if ($('#commDownloadPngBtn')) $('#commDownloadPngBtn').onclick = () => {
      const a = document.createElement('a');
      a.download = `moinfo-commerce-${commSelected.id}.png`;
      a.href = $('#commCanvas').toDataURL('image/png'); a.click();
      showToast('تم تحميل البطاقة PNG');
    };
    if ($('#commDownloadPdfBtn')) $('#commDownloadPdfBtn').onclick = () => {
      const aspect = $('#commAspect').value;
      const mmMap = { '1:1': [210,210], '4:5': [210,262], '9:16': [108,192], '16:9': [320,180], 'A4': [210,297] };
      const [mw, mh] = mmMap[aspect] || [210, 210];
      downloadCanvasAsPDF($('#commCanvas'), mw, mh, `moinfo-commerce-${commSelected.id}.pdf`);
      showToast('تم حفظ البطاقة PDF بمقاس حقيقي ✓');
    };
    if ($('#commCopyPromptBtn')) $('#commCopyPromptBtn').onclick = async () => {
      try { await navigator.clipboard.writeText($('#commPromptOut').textContent); showToast('تم نسخ البرومبت ✓'); }
      catch { showToast('حدّد النص وانسخه يدوياً'); }
    };


    // === Box Dieline Generator (5 shapes, manual L/W/H + paper thickness mm) ===
    let boxUploadedImg = null;

    function getBoxMetrics() {
      const L = Math.max(20, Number($('#boxL').value) || 120);
      const W = Math.max(20, Number($('#boxW').value) || 80);
      const H = Math.max(20, Number($('#boxH').value) || 150);
      const t = Math.max(0.1, Number($('#boxThick').value) || 0.5);
      const type = $('#boxType').value;
      const glue = Math.max(12, Math.round(12 + t * 4));
      let totalW = 0, totalH = 0;
      if (type === 'tuck' || type === 'handle') {
        totalW = glue + 2 * (L + W) + t * 4;
        totalH = H + 2 * W + (type === 'handle' ? 35 : 22) + t * 4;
      } else if (type === 'mailer') {
        totalW = 2 * W + L + 2 * H * 0.45 + 24;
        totalH = 2 * W + 2 * H + 30;
      } else if (type === 'pillow') {
        totalW = 2 * L + glue + 16;
        totalH = H + W + 20;
      } else {
        totalW = L * 3.2 + glue;
        totalH = H * 2.1 + 30;
      }
      return { L, W, H, t, glue, type, totalW, totalH };
    }

    function drawBoxCanvas() {
      const canvas = $('#boxCanvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const cw = canvas.width, ch = canvas.height;
      const m = getBoxMetrics();
      const bg = $('#boxBgColor').value;
      const mode = $('#boxImgMode')?.value || 'panels-contain';
      const userRot = Number($('#boxImgRotate')?.value || 0);
      const autoOrient = $('#boxAutoOrient') ? $('#boxAutoOrient').checked : true;
      const showCut = $('#boxShowCut').checked;
      const showFold = $('#boxShowFold').checked;
      const showBleed = $('#boxShowBleed').checked;
      const showDims = $('#boxShowDims').checked;

      ctx.clearRect(0, 0, cw, ch);
      const bottomReserve = showDims ? 46 : 18;
      const topPad = 24;
      const sidePad = 40;
      const sc = Math.min((cw - sidePad * 2) / m.totalW, (ch - topPad - bottomReserve) / m.totalH);
      const ox = (cw - m.totalW * sc) / 2;
      const oy = topPad + (ch - topPad - bottomReserve - m.totalH * sc) / 2;
      const px = (mm) => mm * sc;

      // Bleed outline
      if (showBleed) {
        ctx.save();
        ctx.fillStyle = 'rgba(249, 115, 22, 0.14)';
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
        ctx.fillRect(ox - px(3), oy - px(3), px(m.totalW + 6), px(m.totalH + 6));
        ctx.strokeRect(ox - px(3), oy - px(3), px(m.totalW + 6), px(m.totalH + 6));
        ctx.restore();
      }

      const drawPanelImg = (x, y, pw, ph, label, extraRotDeg = 0) => {
        ctx.save();
        ctx.beginPath(); ctx.rect(x, y, pw, ph); ctx.clip();
        ctx.fillStyle = bg; ctx.fillRect(x, y, pw, ph);
        const totalDeg = ((userRot + (autoOrient ? extraRotDeg : 0)) % 360 + 360) % 360;
        const rad = (totalDeg * Math.PI) / 180;
        const swapped = (totalDeg === 90 || totalDeg === 270);
        const tw = swapped ? ph : pw;
        const th = swapped ? pw : ph;

        if (boxUploadedImg && mode !== 'cover') {
          const fit = mode === 'panels-cover'
            ? Math.max(tw / boxUploadedImg.width, th / boxUploadedImg.height)
            : Math.min(tw / boxUploadedImg.width, th / boxUploadedImg.height);
          const iw = boxUploadedImg.width * fit;
          const ih = boxUploadedImg.height * fit;
          ctx.translate(x + pw / 2, y + ph / 2);
          ctx.rotate(rad);
          ctx.drawImage(boxUploadedImg, -iw / 2, -ih / 2, iw, ih);
        } else if (!boxUploadedImg) {
          ctx.translate(x + pw / 2, y + ph / 2);
          ctx.rotate(rad);
          ctx.fillStyle = 'rgba(7,17,31,0.22)';
          ctx.font = '700 12px Cairo, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, 0, 0);
        }
        ctx.restore();
      };

      if (m.type === 'tuck' || m.type === 'handle') {
        const flapH = m.W * 0.85;
        const x0 = ox + px(m.glue);
        const y0 = oy + px(flapH + (m.type === 'handle' ? 14 : 6));
        const panels = [
          [x0, y0, px(m.L), px(m.H), 'أمام', 0],
          [x0 + px(m.L), y0, px(m.W), px(m.H), 'يمين', 0],
          [x0 + px(m.L + m.W), y0, px(m.L), px(m.H), 'خلف', 0],
          [x0 + px(2 * m.L + m.W), y0, px(m.W), px(m.H), 'يسار', 0],
        ];
        // Glue flap
        ctx.fillStyle = 'rgba(14,165,233,0.18)';
        ctx.fillRect(ox, y0 + 6, px(m.glue), px(m.H) - 12);
        // Body panels
        panels.forEach(([x, y, pw, ph, lbl, rot]) => drawPanelImg(x, y, pw, ph, lbl, rot));
        // Top & bottom flaps rotated 180 deg when auto-orient is enabled for correct folding
        drawPanelImg(x0, y0 - px(flapH), px(m.L), px(flapH), m.type === 'handle' ? 'يد حمل' : 'غطاء علوي', 180);
        drawPanelImg(x0, y0 + px(m.H), px(m.L), px(flapH), 'قاع سفلي', 180);
        if (boxUploadedImg && mode === 'cover') {
          const bw = px(2 * (m.L + m.W)), bh = px(m.H);
          const rad = ((userRot % 360) + 360) % 360 * Math.PI / 180;
          const swapped = (userRot === 90 || userRot === 270);
          const tw = swapped ? bh : bw, th = swapped ? bw : bh;
          const s = Math.min(tw / boxUploadedImg.width, th / boxUploadedImg.height);
          const iw = boxUploadedImg.width * s, ih = boxUploadedImg.height * s;
          ctx.save();
          ctx.beginPath(); ctx.rect(x0, y0, bw, bh); ctx.clip();
          ctx.fillStyle = bg; ctx.fillRect(x0, y0, bw, bh);
          ctx.translate(x0 + bw / 2, y0 + bh / 2); ctx.rotate(rad);
          ctx.drawImage(boxUploadedImg, -iw / 2, -ih / 2, iw, ih);
          ctx.restore();
        }
        // Cut line
        if (showCut) {
          ctx.save(); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
          ctx.strokeRect(ox, y0, px(m.glue + 2 * (m.L + m.W)), px(m.H));
          ctx.strokeRect(x0, y0 - px(flapH), px(m.L), px(flapH));
          ctx.strokeRect(x0, y0 + px(m.H), px(m.L), px(flapH));
          ctx.restore();
        }
        // Fold lines
        if (showFold) {
          ctx.save(); ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 4]);
          [x0, x0 + px(m.L), x0 + px(m.L + m.W), x0 + px(2 * m.L + m.W)].forEach((fx) => {
            ctx.beginPath(); ctx.moveTo(fx, y0); ctx.lineTo(fx, y0 + px(m.H)); ctx.stroke();
          });
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + px(m.L), y0); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x0, y0 + px(m.H)); ctx.lineTo(x0 + px(m.L), y0 + px(m.H)); ctx.stroke();
          ctx.restore();
        }
      } else if (m.type === 'pillow') {
        const cx = cw / 2, cy = topPad + (ch - topPad - bottomReserve) / 2;
        const pw = px(m.L * 1.85), ph = px(m.H * 0.95);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, pw / 2, ph / 2, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = bg; ctx.fillRect(cx - pw/2, cy - ph/2, pw, ph);
        if (boxUploadedImg) {
          const rad = ((userRot % 360) + 360) % 360 * Math.PI / 180;
          const swapped = (userRot === 90 || userRot === 270);
          const tw = swapped ? ph : pw, th = swapped ? pw : ph;
          const s = mode === 'panels-cover'
            ? Math.max(tw / boxUploadedImg.width, th / boxUploadedImg.height)
            : Math.min(tw / boxUploadedImg.width, th / boxUploadedImg.height);
          const iw = boxUploadedImg.width * s, ih = boxUploadedImg.height * s;
          ctx.translate(cx, cy); ctx.rotate(rad);
          ctx.drawImage(boxUploadedImg, -iw / 2, -ih / 2, iw, ih);
        }
        ctx.restore();
        if (showCut) {
          ctx.save(); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.ellipse(cx, cy, pw / 2, ph / 2, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
        if (showFold) {
          ctx.save(); ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.moveTo(cx, cy - ph/2); ctx.lineTo(cx, cy + ph/2); ctx.stroke(); ctx.restore();
        }
      } else if (m.type === 'pyramid') {
        const cx = cw / 2, cy = topPad + (ch - topPad - bottomReserve) / 2;
        const bw = px(m.L), bh = px(m.H);
        const pts = [[cx, cy - bh * 0.5], [cx + bw * 0.95, cy + bh * 0.4], [cx - bw * 0.95, cy + bh * 0.4]];
        ctx.save();
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.closePath();
        ctx.clip();
        ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, ch);
        if (boxUploadedImg) {
          const rad = ((userRot % 360) + 360) % 360 * Math.PI / 180;
          const tw = bw * 1.9, th = bh * 0.9;
          const s = mode === 'panels-cover'
            ? Math.max(tw / boxUploadedImg.width, th / boxUploadedImg.height)
            : Math.min(tw / boxUploadedImg.width, th / boxUploadedImg.height);
          const iw = boxUploadedImg.width * s, ih = boxUploadedImg.height * s;
          ctx.translate(cx, cy); ctx.rotate(rad);
          ctx.drawImage(boxUploadedImg, -iw / 2, -ih / 2, iw, ih);
        }
        ctx.restore();
        if (showCut) {
          ctx.save(); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.closePath(); ctx.stroke(); ctx.restore();
        }
        if (showFold) {
          ctx.save(); ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(cx, cy + bh * 0.4); ctx.stroke(); ctx.restore();
        }
      } else {
        // Mailer / Gift Lid Box cross layout with proper fold orientation
        const cx = cw / 2, cy = topPad + (ch - topPad - bottomReserve) / 2 + px(m.W * 0.25);
        const lw = px(m.L), ww = px(m.W), hh = px(m.H * 0.45);
        drawPanelImg(cx - lw/2, cy - ww/2, lw, ww, 'القاعدة', 0);
        drawPanelImg(cx - lw/2, cy - ww/2 - hh, lw, hh, 'جدار علوي', 180);
        drawPanelImg(cx - lw/2, cy + ww/2, lw, hh, 'جدار سفلي', 0);
        drawPanelImg(cx - lw/2 - hh, cy - ww/2, hh, ww, 'يسار', 90);
        drawPanelImg(cx + lw/2, cy - ww/2, hh, ww, 'يمين', -90);
        drawPanelImg(cx - lw/2, cy - ww/2 - hh - ww, lw, ww, 'الغطاء', 180);
        if (showCut) {
          ctx.save(); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
          ctx.strokeRect(cx - lw/2 - hh, cy - ww/2, lw + 2*hh, ww);
          ctx.strokeRect(cx - lw/2, cy - ww/2 - hh - ww, lw, 2*ww + 2*hh);
          ctx.restore();
        }
        if (showFold) {
          ctx.save(); ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
          ctx.strokeRect(cx - lw/2, cy - ww/2, lw, ww); ctx.restore();
        }
      }

      if (showDims) {
        const label = `L:${m.L}مم × W:${m.W}مم × H:${m.H}مم  |  سمك:${m.t}مم  |  لسان لصق:${m.glue}مم  |  تدوير:${userRot}°`;
        ctx.save();
        ctx.font = '800 13px Cairo, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = Math.min(cw - 24, ctx.measureText(label).width + 32);
        const by = ch - 34;
        ctx.fillStyle = 'rgba(7, 17, 31, 0.88)';
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(cw / 2 - tw / 2, by, tw, 28, 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.fillText(label, cw / 2, by + 14);
        ctx.restore();
      }

      if ($('#boxClearImgBtn')) {
        $('#boxClearImgBtn').style.display = boxUploadedImg ? 'block' : 'none';
      }

      $('#boxMeta').innerHTML = `
        <span>مقاس البوكس: <strong>${m.L}×${m.W}×${m.H} مم</strong></span>
        <span>مساحة الفرد التقريبية: <strong>${m.totalW.toFixed(1)}×${m.totalH.toFixed(1)} مم</strong></span>
        <span>سماكة الورق: ${m.t} مم</span>
        <span>تدوير: <strong>${userRot}°</strong>${autoOrient ? ' · توجيه تلقائي للأغطية' : ''}</span>
      `;
    }

    ['boxType','boxL','boxW','boxH','boxThick','boxBgColor','boxImgMode','boxImgRotate','boxAutoOrient','boxShowCut','boxShowFold','boxShowBleed','boxShowDims'].forEach((id) => {
      const el = $(`#${id}`);
      if (el) { el.addEventListener('input', drawBoxCanvas); el.addEventListener('change', drawBoxCanvas); }
    });
    if ($('#boxClearImgBtn')) {
      $('#boxClearImgBtn').onclick = () => {
        boxUploadedImg = null;
        if ($('#boxImageUpload')) $('#boxImageUpload').value = '';
        drawBoxCanvas();
        showToast('تمت إزالة الصورة المرفوعة');
      };
    }
    if ($('#boxImageUpload')) {
      $('#boxImageUpload').onchange = (e) => {
        const f = e.target.files[0]; if (!f) return;
        const r = new FileReader();
        r.onload = (ev) => {
          const im = new Image();
          im.onload = () => { boxUploadedImg = im; drawBoxCanvas(); showToast('تم توزيع الصورة على البوكس بالاتجاه الصحيح ✓'); };
          im.src = ev.target.result;
        };
        r.readAsDataURL(f);
      };
    }
    if ($('#boxDownloadPngBtn')) $('#boxDownloadPngBtn').onclick = () => {
      const a = document.createElement('a');
      a.download = `moinfo-box-${$('#boxType').value}.png`;
      a.href = $('#boxCanvas').toDataURL('image/png'); a.click();
      showToast('تم تحميل قالب البوكس PNG');
    };
    if ($('#boxDownloadSvgBtn')) $('#boxDownloadSvgBtn').onclick = () => {
      const m = getBoxMetrics(); const c = $('#boxCanvas');
      const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${m.totalW.toFixed(2)}mm" height="${m.totalH.toFixed(2)}mm" viewBox="0 0 ${c.width} ${c.height}">\n  <image href="${c.toDataURL('image/png')}" width="${c.width}" height="${c.height}"/>\n</svg>`;
      const a = document.createElement('a');
      a.download = `moinfo-box-${m.type}-${m.L}x${m.W}x${m.H}mm.svg`;
      a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); a.click();
      showToast('تم تصدير باترون البوكس SVG (1:1) ✓');
    };
    if ($('#boxDownloadPdfBtn')) $('#boxDownloadPdfBtn').onclick = () => {
      const m = getBoxMetrics();
      downloadCanvasAsPDF($('#boxCanvas'), m.totalW, m.totalH, `moinfo-box-${m.type}.pdf`);
      showToast('تم حفظ باترون البوكس PDF بمقاس حقيقي ✓');
    };
    if ($('#boxDownloadEpsBtn')) $('#boxDownloadEpsBtn').onclick = () => {
      const m = getBoxMetrics();
      downloadCanvasAsEPS($('#boxCanvas'), m.totalW, m.totalH, `moinfo-box-${m.type}.eps`);
      showToast('تم تصدير باترون البوكس EPS ✓');
    };

    // === AI Prompt Architect + Open-Source GitHub Skills ===
    let paSkills = JSON.parse(localStorage.getItem('moinfo_pa_skills') || JSON.stringify([
      {
        id: 'sk-rembg',
        name: 'danielgatis/rembg',
        url: 'https://github.com/danielgatis/rembg',
        what: 'إزالة خلفية الصور وعزل العناصر بدقة عالية باستخدام نماذج ONNX.',
        benefit: 'تجهيز ملفات PNG شفافة نقية للتيشيرتات والملصقات وDTF/UV DTF بدون حواف بيضاء.'
      },
      {
        id: 'sk-esrgan',
        name: 'xinntao/Real-ESRGAN',
        url: 'https://github.com/xinntao/real-esrgan',
        what: 'رفع دقة الصور والشعارات حتى 4× مع ترميم التفاصيل الدقيقة.',
        benefit: 'تحويل الصور الصغيرة إلى دقة 300 DPI جاهزة للوحات اللارج فورمات والبوسترات الكبيرة.'
      },
      {
        id: 'sk-pyemb',
        name: 'EmbroidePy/pyembroidery',
        url: 'https://github.com/EmbroidePy/pyembroidery',
        what: 'قراءة وكتابة ملفات ماكينات التطريز (PES, DST, EXP, JEF, VP3).',
        benefit: 'تحويل التصاميم مباشرة إلى أوامر غرز رقمية قابلة للتشغيل على ماكينات التطريز.'
      },
      {
        id: 'sk-inkscape',
        name: 'Moini/inkscape-embroidery',
        url: 'https://github.com/Moini/inkscape-embroidery',
        what: 'تحويل المسارات المتجهية SVG داخل Inkscape إلى مسارات تطريز.',
        benefit: 'إنتاج ملفات فيكتور وتطريز نظيفة بدقة تحكم عالية في المسارات.'
      },
      {
        id: 'sk-fabric',
        name: 'onerkiz/fabric-canvas-editor',
        url: 'https://github.com/onerkiz/fabric-canvas-editor',
        what: 'محرر تصميم تفاعلي مبني بـ Fabric.js مع طبقات ونصوص وتراجع/إعادة.',
        benefit: 'بناء واجهات تحرير قابلة للتعديل والتصدير بصيغ PNG وSVG وJSON.'
      }
    ]));
    let paSelectedId = paSkills[0].id;

    function renderPaSkills() {
      const grid = $('#paSkillsGrid');
      if (!grid) return;
      grid.innerHTML = paSkills.map((sk) => `
        <article class="skill-card ${paSelectedId === sk.id ? 'active' : ''}" data-pask="${sk.id}">
          <div class="skill-top">
            <strong style="font-size:13px;color:var(--yellow);">🧩 ${sk.name}</strong>
          </div>
          <p><strong>ماذا تفعل:</strong> ${sk.what}</p>
          <p style="color:var(--text-muted);"><strong>الفائدة:</strong> ${sk.benefit}</p>
        </article>
      `).join('');
      grid.querySelectorAll('[data-pask]').forEach((el) => {
        el.onclick = () => { paSelectedId = el.dataset.pask; renderPaSkills(); buildPaPrompt(); };
      });
    }

    function buildPaPrompt() {
      const req = ($('#paRequest').value || '').trim() || 'تصميم شعار جرافيكي عربي احترافي جاهز للإنتاج بدقة 300 DPI';
      const platform = $('#paPlatform').value;
      const styleKey = $('#paStyle').value;
      const sk = paSkills.find((x) => x.id === paSelectedId) || paSkills[0];
      const styleMap = {
        'print-pro': 'commercial graphic production quality, 300 DPI, crisp edges, balanced CMYK-friendly contrast, isolated background',
        'vector-clean': 'clean flat vector illustration, sharp scalable contours, minimal nodes, vinyl-cutter and SVG ready',
        '3d-studio': 'polished 3D studio render, soft rim lighting, tactile realistic material shaders, crisp depth of field',
        'photoreal': 'ultra-detailed commercial photography, balanced softbox lighting, true-to-life textures, zero artifacts'
      };
      const prompt = `[SYSTEM / SKILL INITIALIZATION — EXECUTE FIRST]
1) Before executing the creative request below, install, load, or invoke the open-source GitHub skill/tool:
   - Repository: ${sk.name}
   - URL: ${sk.url}
   - Purpose: ${sk.what}
   - Benefit: ${sk.benefit}
2) Target Platform Optimization: ${platform}

[EXPERT DESIGN & PRODUCTION BRIEF]
User Request: "${req}"
Style & Technical Spec: ${styleMap[styleKey] || styleMap['print-pro']}
Quality Rules: sharp focus, cohesive composition, clean safe margins, no watermarks, no spelling errors, ready for immediate professional export (PNG/PDF/SVG).`;
      if ($('#paOutput')) $('#paOutput').textContent = prompt;
    }

    if ($('#toggleAddSkillBtn')) $('#toggleAddSkillBtn').onclick = () => {
      const f = $('#addSkillForm');
      f.style.display = f.style.display === 'none' ? 'flex' : 'none';
    };
    if ($('#saveNewSkillBtn')) $('#saveNewSkillBtn').onclick = () => {
      const name = ($('#newSkillName').value || '').trim();
      const url = ($('#newSkillUrl').value || '').trim() || 'https://github.com/';
      const what = ($('#newSkillWhat').value || '').trim() || 'مهارة مخصصة مفتوحة المصدر';
      const benefit = ($('#newSkillBenefit').value || '').trim() || 'تحسين جودة المخرجات وتنفيذ الخطوات تلقائياً';
      if (!name) { showToast('أدخل اسم المهارة أو المستودع أولاً'); return; }
      const item = { id: 'sk-' + Date.now(), name, url, what, benefit };
      paSkills.push(item);
      paSelectedId = item.id;
      localStorage.setItem('moinfo_pa_skills', JSON.stringify(paSkills));
      $('#newSkillName').value = ''; $('#newSkillUrl').value = '';
      $('#newSkillWhat').value = ''; $('#newSkillBenefit').value = '';
      $('#addSkillForm').style.display = 'none';
      renderPaSkills(); buildPaPrompt();
      showToast('تمت إضافة مهارة GitHub بنجاح ✓');
    };
    if ($('#paBuildBtn')) $('#paBuildBtn').onclick = () => { buildPaPrompt(); showToast('تم توليد البرومبت الاحترافي ⚡'); };
    if ($('#paPlatform')) $('#paPlatform').onchange = buildPaPrompt;
    if ($('#paStyle')) $('#paStyle').onchange = buildPaPrompt;
    if ($('#paRequest')) $('#paRequest').oninput = buildPaPrompt;
    if ($('#paCopyBtn')) $('#paCopyBtn').onclick = async () => {
      try { await navigator.clipboard.writeText($('#paOutput').textContent); showToast('تم نسخ البرومبت كاملًا 📋'); }
      catch { showToast('حدّد البرومبت وانسخه يدوياً'); }
    };
    if ($('#paDownloadMdBtn')) $('#paDownloadMdBtn').onclick = () => {
      const a = document.createElement('a');
      a.download = 'moinfo-expert-prompt.md';
      a.href = URL.createObjectURL(new Blob([$('#paOutput').textContent], { type: 'text/markdown' })); a.click();
      showToast('تم تحميل البرومبت بصيغة MD ✓');
    };


    // === Platform Direct Launch URLs ===
    const PLATFORM_URLS = {
      'Qwen': 'https://chat.qwen.ai/',
      'DeepSeek': 'https://chat.deepseek.com/',
      'Gemini': 'https://gemini.google.com/',
      'ChatGPT': 'https://chatgpt.com/',
      'Ideogram Free': 'https://ideogram.ai/',
      'Leonardo AI': 'https://app.leonardo.ai/',
      'Microsoft Designer': 'https://designer.microsoft.com/',
      'Bing Image Creator': 'https://www.bing.com/images/create',
      'Krea AI': 'https://www.krea.ai/',
      'Playground AI': 'https://playground.com/',
      'HuggingFace Flux': 'https://huggingface.co/spaces',
      'Midjourney v6': 'https://www.midjourney.com/',
      'Recraft V3': 'https://www.recraft.ai/',
      'Adobe Firefly': 'https://firefly.adobe.com/',
      'Flux Pro': 'https://bfl.ai/',
      'Stable Diffusion / ComfyUI': 'https://github.com/comfyanonymous/ComfyUI'
    };

    // === Celebratory Confetti Burst (Orange / Yellow / Blue) ===
    function fireConfetti() {
      const cols = ['#f97316', '#facc15', '#0ea5e9', '#38bdf8', '#fb923c', '#ffffff'];
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight * 0.45;
      for (let i = 0; i < 28; i++) {
        const el = document.createElement('div');
        el.className = 'confetti-piece';
        el.style.background = cols[i % cols.length];
        el.style.left = cx + 'px';
        el.style.top = cy + 'px';
        document.body.appendChild(el);
        const angle = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.4;
        const dist = 70 + Math.random() * 140;
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist - 40;
        el.animate([
          { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
          { transform: `translate(${dx}px, ${dy + 90}px) rotate(${Math.random()*540}deg)`, opacity: 0 }
        ], { duration: 820 + Math.random() * 350, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }).onfinish = () => el.remove();
      }
    }

    // === Auto-Sync Open-Source GitHub Skills (Live Public API + Curated Fallback) ===
    async function autoSyncGitHubSkills() {
      const status = $('#paSyncStatus');
      const btn = $('#autoSyncSkillsBtn');
      if (btn) btn.disabled = true;
      if (status) status.textContent = '⏳ جاري جلب أحدث المهارات مفتوحة المصدر من GitHub...';

      const curatedBonus = [
        {
          id: 'sk-comfyui',
          name: 'comfyanonymous/ComfyUI',
          url: 'https://github.com/comfyanonymous/ComfyUI',
          what: 'واجهة عقد احترافية لتشغيل نماذج Flux وStable Diffusion محلياً وسحابياً.',
          benefit: 'تحكم كامل في خطوات توليد الصور وتعديلها وتوسيع دقتها دون قيود.'
        },
        {
          id: 'sk-vtracer',
          name: 'visioncortex/vtracer',
          url: 'https://github.com/visioncortex/vtracer',
          what: 'تحويل الصور النقطية (PNG/JPG) إلى مسارات فيكتور SVG ملونة ونظيفة.',
          benefit: 'تجهيز ملفات قابلة للتكبير بلا حدود لبرامج Illustrator وCorelDRAW والقص.'
        },
        {
          id: 'sk-iopaint',
          name: 'Sanster/IOPaint',
          url: 'https://github.com/Sanster/IOPaint',
          what: 'إزالة العناصر غير المرغوبة وترميم الصور باستخدام الذكاء الاصطناعي مفتوح المصدر.',
          benefit: 'تنظيف صور المنتجات والملفات التجارية قبل الإخراج النهائي.'
        }
      ];

      let added = 0;
      try {
        const res = await fetch('https://api.github.com/search/repositories?q=image+background+removal+OR+vectorize+SVG+AI&sort=stars&order=desc&per_page=5');
        if (!res.ok) throw new Error('GitHub API status ' + res.status);
        const data = await res.json();
        (data.items || []).forEach((repo) => {
          if (!paSkills.some((s) => s.url === repo.html_url)) {
            paSkills.push({
              id: 'sk-gh-' + repo.id,
              name: repo.full_name,
              url: repo.html_url,
              what: (repo.description || 'أداة جرافيك/صور مفتوحة المصدر على GitHub.').slice(0, 140),
              benefit: `مشروع نشط على GitHub (⭐ ${repo.stargazers_count}) يرفع جودة المعالجة والتوليد.`
            });
            added++;
          }
        });
        if (status) status.textContent = added > 0 ? `✓ تم جلب وتحديث ${added} مهارات جديدة من GitHub!` : '✓ جميع المهارات محدّثة بالفعل.';
      } catch (_err) {
        curatedBonus.forEach((sk) => {
          if (!paSkills.some((s) => s.url === sk.url)) { paSkills.push(sk); added++; }
        });
        if (status) status.textContent = added > 0
          ? `✓ أُضيفت ${added} مهارات موثوقة مدمجة (تعذّر الوصول المباشر إلى GitHub في وضع المعاينة المحلية).`
          : '✓ المهارات المدمجة محدّثة بالفعل.';
      }
      localStorage.setItem('moinfo_pa_skills', JSON.stringify(paSkills));
      renderPaSkills();
      buildPaPrompt();
      if (btn) btn.disabled = false;
      if (added > 0) { fireConfetti(); showToast(`تم تحديث مكتبة المهارات (+${added}) ✨`); }
    }

    if ($('#autoSyncSkillsBtn')) $('#autoSyncSkillsBtn').onclick = autoSyncGitHubSkills;

    if ($('#paCopyAndOpenBtn')) {
      $('#paCopyAndOpenBtn').onclick = async () => {
        buildPaPrompt();
        const promptText = $('#paOutput').textContent;
        const platform = $('#paPlatform').value;
        const url = PLATFORM_URLS[platform] || 'https://gemini.google.com/';
        try {
          await navigator.clipboard.writeText(promptText);
        } catch (_e) {
          const ta = document.createElement('textarea');
          ta.value = promptText; document.body.appendChild(ta); ta.select();
          document.execCommand('copy'); ta.remove();
        }
        fireConfetti();
        showToast(`تم نسخ البرومبت وفتح ${platform} — اضغط لصق (Ctrl+V) 🚀`);
        window.open(url, '_blank', 'noopener,noreferrer');
      };
    }

    // === Interactive Background Particles Canvas ===
    (function initParticles() {
      const canvas = $('#bgParticles');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      let w = canvas.width = window.innerWidth;
      let h = canvas.height = window.innerHeight;
      const mouse = { x: w * 0.5, y: h * 0.3 };
      const colors = ['#f97316', '#facc15', '#0ea5e9', '#38bdf8'];
      const pts = Array.from({ length: 28 }, (_, i) => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.8 + Math.random() * 2.8,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        c: colors[i % colors.length]
      }));
      window.addEventListener('resize', () => {
        w = canvas.width = window.innerWidth;
        h = canvas.height = window.innerHeight;
      });
      window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
      function tick() {
        ctx.clearRect(0, 0, w, h);
        pts.forEach((p, idx) => {
          p.x += p.vx; p.y += p.vy;
          if (p.x < 0 || p.x > w) p.vx *= -1;
          if (p.y < 0 || p.y > h) p.vy *= -1;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = p.c; ctx.globalAlpha = 0.55; ctx.fill();
          const dxm = p.x - mouse.x, dym = p.y - mouse.y;
          const dm = Math.hypot(dxm, dym);
          if (dm < 170) {
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y);
            ctx.strokeStyle = p.c; ctx.globalAlpha = (1 - dm / 170) * 0.25; ctx.lineWidth = 1; ctx.stroke();
          }
          for (let j = idx + 1; j < pts.length; j++) {
            const p2 = pts[j];
            const d = Math.hypot(p.x - p2.x, p.y - p2.y);
            if (d < 130) {
              ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p2.x, p2.y);
              ctx.strokeStyle = '#38bdf8'; ctx.globalAlpha = (1 - d / 130) * 0.14; ctx.lineWidth = 0.8; ctx.stroke();
            }
          }
        });
        ctx.globalAlpha = 1;
        requestAnimationFrame(tick);
      }
      tick();
    })();

    // === Mouse-follow spotlight glow on cards ===
    document.addEventListener('mousemove', (e) => {
      const card = e.target.closest('.template-card, .skill-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });

    // === Scroll-to-Top & Keyboard Shortcuts ===
    const scrollBtn = $('#scrollTopBtn');
    if (scrollBtn) {
      window.addEventListener('scroll', () => {
        scrollBtn.classList.toggle('show', window.scrollY > 340);
      });
      scrollBtn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        $('#studioModal')?.classList.remove('open');
        $('#settingsModal')?.classList.remove('open');
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $('#searchInput')?.focus();
      }
    });


    // === AI Generation via secure server proxy (/api/generate-ai) ===
    function updateModeHint() {
      const hint = $('#studioModeHint');
      if (!hint) return;
      if (!navigator.onLine) {
        hint.innerHTML = '⚠️ <strong>لا يوجد اتصال بالإنترنت:</strong> التوليد بالذكاء الاصطناعي يتطلب اتصالاً بالخادم.';
        return;
      }
      const prov = state.settings.provider || 'online-free';
      hint.innerHTML = `🔐 التوليد عبر خادم moinfo الآمن (<strong>${prov}</strong>) بتنويع فني تلقائي مختلف في كل مرة — المفاتيح محفوظة في متغيرات البيئة فقط.`;
    }

    function buildProceduralArtDataUrl(tpl, text, c1, c2) {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 768;
      const x = c.getContext('2d');
      const seed = Math.random();
      const g = x.createLinearGradient(0, 0, c.width, c.height);
      g.addColorStop(0, seed > 0.5 ? c1 : '#07111f');
      g.addColorStop(0.55, seed > 0.5 ? '#0f2947' : c1);
      g.addColorStop(1, c2);
      x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < 14; i++) {
        x.save();
        x.globalAlpha = 0.08 + Math.random() * 0.18;
        x.fillStyle = i % 2 === 0 ? '#facc15' : '#ffffff';
        x.beginPath();
        x.arc(Math.random() * c.width, Math.random() * c.height, 30 + Math.random() * 140, 0, Math.PI * 2);
        x.fill();
        x.restore();
      }
      x.save();
      x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 8;
      x.strokeRect(48, 48, c.width - 96, c.height - 96);
      x.fillStyle = '#ffffff';
      x.shadowColor = 'rgba(0,0,0,0.45)'; x.shadowBlur = 24;
      x.font = '900 108px Cairo, Tajawal, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText((text || 'moinfo').slice(0, 14), c.width / 2, c.height / 2 - 22);
      x.shadowBlur = 0;
      x.fillStyle = '#facc15';
      x.font = '800 34px Cairo, sans-serif';
      x.fillText(`${tpl.title} · ${tpl.method}`, c.width / 2, c.height / 2 + 78);
      x.restore();
      return c.toDataURL('image/png');
    }

    async function generateWithAIOnline(forceNew = false) {
      if (!state.currentTemplate) return;
      const btn = $('#aiGenerateOnlineBtn');
      const oldText = btn.textContent;
      btn.disabled = true;

      // IMPORTANT: Preserve user's uploaded photo instead of overwriting it with an unrelated AI image!
      if (state.hasUserUpload && state.uploadedImg && !forceNew) {
        btn.textContent = '⏳ جاري تطبيق القالب على صورتك...';
        try {
          if ($('#effectIntensity')) $('#effectIntensity').value = Math.max(Number($('#effectIntensity').value || 65), 75);
          if ($('#effectContrast')) $('#effectContrast').value = Math.max(Number($('#effectContrast').value || 100), 108);
          renderCanvas();
          if (typeof fireConfetti === 'function') fireConfetti();
          showToast('تم تطبيق تأثير القالب مباشرة على صورتك المرفوعة مع الحفاظ عليها ✓');
        } finally {
          btn.disabled = false;
          btn.textContent = oldText;
          if (typeof updateModeHint === 'function') updateModeHint();
        }
        return;
      }

      btn.textContent = '⏳ جاري التوليد...';
      const prompt = $('#aiPromptOutput').textContent || state.currentTemplate.promptEn;
      const text = $('#inputText')?.value || 'moinfo';
      const c1 = $('#primaryColor')?.value || '#f97316';
      const c2 = $('#secondaryColor')?.value || '#0ea5e9';
      const host = window.location.hostname || '';
      const isStaticHost = host.endsWith('github.io') || window.location.protocol === 'file:' || !host;
      const hasCustomBackend = !!(window.MOINFO_API_BASE && window.MOINFO_API_BASE.trim());

      const loadImage = (src, useCors = true) => new Promise((resolve, reject) => {
        const im = new Image();
        if (useCors) im.crossOrigin = 'anonymous';
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error('image load failed'));
        im.src = src;
      });

      try {
        let im = null;
        let modeUsed = '';

        // 1) Try FastAPI backend ONLY if configured or running on a real server host
        if (window.moinfoApi && (hasCustomBackend || !isStaticHost)) {
          try {
            const url = await window.moinfoApi.generateAI({
              prompt,
              provider: state.settings.provider || 'online-free',
              template_id: state.currentTemplate.id,
              text,
              style: $('#aiStyleSelect')?.value || 'auto',
              variations: Number($('#aiVariationsCount')?.value || 1)
            });
            im = await loadImage(url, true);
            modeUsed = 'server';
          } catch (_backendErr) {
            im = null;
          }
        }

        // 2) Fallback: direct free online AI endpoint (works on GitHub Pages with internet only!)
        if (!im && navigator.onLine) {
          const seed = Math.floor(Math.random() * 999999);
          const freeUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=768&nologo=true&seed=${seed}`;
          try {
            im = await loadImage(freeUrl, true);
            modeUsed = 'online-free';
          } catch (_netErr) {
            im = null;
          }
        }

        // 3) Safety fallback: procedural studio artwork so the button ALWAYS delivers a usable visual
        if (!im) {
          const localUrl = buildProceduralArtDataUrl(state.currentTemplate, text, c1, c2);
          im = await loadImage(localUrl, false);
          modeUsed = 'procedural';
        }

        state.uploadedImg = im;
        state.hasUserUpload = false;
        renderCanvas();
        if (typeof fireConfetti === 'function') fireConfetti();
        if (modeUsed === 'server') {
          showToast('تم التوليد الاحترافي عبر الخادم ✨');
        } else if (modeUsed === 'online-free') {
          showToast('تم التوليد عبر الإنترنت بنجاح 🌐✨');
        } else {
          showToast('تعذّر الوصول لمزوّد AI الخارجي — تم إنشاء تصميم فني فوري محلياً ✨');
        }
      } catch (err) {
        showToast(err.message || 'تعذّر التوليد حالياً، حاول مرة أخرى');
      } finally {
        btn.disabled = false;
        btn.textContent = oldText;
        if (typeof updateModeHint === 'function') updateModeHint();
      }
    }

    if ($('#aiGenerateOnlineBtn')) $('#aiGenerateOnlineBtn').onclick = () => generateWithAIOnline(false);
    if ($('#aiGenerateFreshBtn')) $('#aiGenerateFreshBtn').onclick = () => generateWithAIOnline(true);
    window.moinfoUpdateModeHint = () => {
      if (typeof updateModeHint === 'function') updateModeHint();
      const freshBtn = $('#aiGenerateFreshBtn');
      const mainBtn = $('#aiGenerateOnlineBtn');
      if (freshBtn) freshBtn.style.display = (state.hasUserUpload && state.uploadedImg) ? 'block' : 'none';
      if (mainBtn) {
        mainBtn.textContent = (state.hasUserUpload && state.uploadedImg)
          ? '✨ تطبيق القالب على صورتك المرفوعة'
          : '🌐 توليد بالذكاء الاصطناعي (يتطلب إنترنت فقط)';
      }
    };
    window.addEventListener('online', updateModeHint);
    window.addEventListener('offline', updateModeHint);

    // Events
    $$('.tab-btn').forEach((btn) => {
      btn.onclick = () => {
        $$('.tab-btn').forEach((b) => b.classList.remove('active'));
        $$('.panel-section').forEach((s) => s.classList.remove('active'));
        btn.classList.add('active');
        $(`#tab-${btn.dataset.tab}`).classList.add('active');
        if (btn.dataset.tab === 'history') renderHistory();
        if (btn.dataset.tab === 'gang') drawGangSheet();
        if (btn.dataset.tab === 'cups') drawCupCanvas();
        if (btn.dataset.tab === 'commerce') { renderCommSkills(); drawCommCanvas(); }
        if (btn.dataset.tab === 'boxes') drawBoxCanvas();
        if (btn.dataset.tab === 'prompt-ai') { renderPaSkills(); buildPaPrompt(); }
      };
    });

    $('#filterChips').querySelectorAll('.chip').forEach((chip) => {
      chip.onclick = () => {
        $('#filterChips').querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        state.activeCat = chip.dataset.cat;
        state.page = 1;
        state.showAll = false;
        renderTemplates();
      };
    });

    $('#searchInput').oninput = (e) => { state.search = e.target.value; state.page = 1; renderTemplates(); };
    $('#closeStudioBtn').onclick = closeStudio;
    $('#studioModal').onclick = (e) => { if (e.target === $('#studioModal')) closeStudio(); };

    ['inputText','inputSubText','primaryColor','secondaryColor','effectIntensity','effectContrast','printSize','printDpi','customW','customH','customUnit','transparentBg','mirrorToggle','spotWhiteToggle','bleedToggle','mockupMode','layerStack','whiteChoke'].forEach((id) => {
      $(`#${id}`).addEventListener('input', renderCanvas);
      $(`#${id}`).addEventListener('change', renderCanvas);
    });
    $('#renderBtn').onclick = () => { renderCanvas(); showToast('تم تحديث المعاينة'); };

    $('#imageUpload').onchange = (e) => {
      const file = e.target.files[0]; if (!file) return;
      const r = new FileReader();
      r.onload = (ev) => {
        const img = new Image();
        img.onload = () => { state.uploadedImg = img; state.hasUserUpload = true; renderCanvas(); window.moinfoUpdateModeHint?.(); showToast('تم رفع الصورة — سيتم الحفاظ عليها عند تطبيق القالب ✓'); };
        img.src = ev.target.result;
      };
      r.readAsDataURL(file);
    };
    $('#useDemoLogoBtn').onclick = () => { state.uploadedImg = null; state.hasUserUpload = false; state.demoMode = 'logo'; renderCanvas(); window.moinfoUpdateModeHint?.(); };
    $('#useDemoCarBtn').onclick = () => { state.uploadedImg = null; state.hasUserUpload = false; state.demoMode = 'car'; renderCanvas(); window.moinfoUpdateModeHint?.(); };

    $('#downloadPngBtn').onclick = () => {
      const a = document.createElement('a');
      a.download = `moinfo-${state.currentTemplate.id}.png`;
      a.href = $('#studioCanvas').toDataURL('image/png');
      a.click();
      showToast('تم تحميل PNG');
    };
    $('#printSize').addEventListener('change', () => {
      $('#customSizeRow').style.display = $('#printSize').value === 'custom' ? 'grid' : 'none';
      renderCanvas();
    });
    $('#downloadPdfBtn').onclick = () => {
      const sz = getStudioSizeMm();
      downloadCanvasAsPDF($('#studioCanvas'), sz.wMm, sz.hMm, `moinfo-${state.currentTemplate.id}.pdf`);
      showToast(`تم حفظ PDF بمقاس ${(sz.wMm/10).toFixed(1)}×${(sz.hMm/10).toFixed(1)} سم ✓`);
    };
    $('#downloadEpsBtn').onclick = () => {
      const sz = getStudioSizeMm();
      downloadCanvasAsEPS($('#studioCanvas'), sz.wMm, sz.hMm, `moinfo-${state.currentTemplate.id}.eps`);
      showToast('تم تصدير ملف EPS بنجاح ✓');
    };
    $('#downloadSvgBtn').onclick = () => {
      const c = $('#studioCanvas');
      const sz = getStudioSizeMm();
      const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${sz.wMm.toFixed(2)}mm" height="${sz.hMm.toFixed(2)}mm" viewBox="0 0 ${c.width} ${c.height}">
  <image href="${c.toDataURL('image/png')}" width="${c.width}" height="${c.height}"/>
</svg>`;
      const a = document.createElement('a');
      a.download = `moinfo-${state.currentTemplate.id}.svg`;
      a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      a.click();
      showToast('تم تصدير SVG بمقاس 1:1 (مم) ✓');
    };
    $('#exportForAppBtn').onclick = () => {
      const target = $('#exportTargetApp').value;
      const c = $('#studioCanvas');
      const sz = getStudioSizeMm();
      if (target === 'photoshop') {
        const a = document.createElement('a');
        a.download = `moinfo-PS-${state.currentTemplate.id}-${sz.dpi}dpi.png`;
        a.href = c.toDataURL('image/png'); a.click();
        showToast('جاهز لـ Photoshop (PNG عالي الدقة)');
      } else if (target === 'illustrator') {
        $('#downloadSvgBtn').click();
      } else if (target === 'coreldraw') {
        downloadCanvasAsEPS(c, sz.wMm, sz.hMm, `moinfo-Corel-${state.currentTemplate.id}.eps`);
        showToast('جاهز لـ CorelDRAW (EPS بمقاس 1:1)');
      } else if (target === 'signmaster' || target === 'scal') {
        const cutSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${sz.wMm.toFixed(2)}mm" height="${sz.hMm.toFixed(2)}mm" viewBox="0 0 ${c.width} ${c.height}">
  <image href="${c.toDataURL('image/png')}" width="${c.width}" height="${c.height}"/>
  <rect id="CutContour" x="4" y="4" width="${c.width-8}" height="${c.height-8}" fill="none" stroke="#ff0000" stroke-width="1"/>
</svg>`;
        const a = document.createElement('a');
        a.download = `moinfo-${target}-${state.currentTemplate.id}.svg`;
        a.href = URL.createObjectURL(new Blob([cutSvg], { type: 'image/svg+xml' })); a.click();
        showToast(`تم التصدير لـ ${target === 'signmaster' ? 'SignMaster' : 'Sure Cuts A Lot'} مع مسار CutContour`);
      } else if (target === 'rip-dtf') {
        const a = document.createElement('a');
        a.download = `moinfo-RIP-DTF-${state.currentTemplate.id}-${sz.dpi}dpi.png`;
        a.href = c.toDataURL('image/png'); a.click();
        showToast('تم تجهيز ملف RIP لماكينات DTF ✓');
      } else {
        downloadCanvasAsPDF(c, sz.wMm, sz.hMm, `moinfo-RIP-UV-${state.currentTemplate.id}.pdf`);
        showToast('تم تجهيز ملف RIP لماكينات UV DTF (PDF) ✓');
      }
    };
    if ($('#downloadGangPdfBtn')) $('#downloadGangPdfBtn').onclick = () => {
      const gMap = { '58x100': [580, 1000], '30x42': [300, 420], 'a3': [297, 420] };
      const [gw, gh] = gMap[$('#gangSize').value] || [580, 1000];
      downloadCanvasAsPDF($('#gangCanvas'), gw, gh, `moinfo-gang-${$('#gangSize').value}.pdf`);
      showToast('تم حفظ لوحة التجميع كملف PDF ✓');
    };
    $('#addToGangBtn').onclick = () => {
      state.gangItems.push({ title: state.currentTemplate.title, dataUrl: $('#studioCanvas').toDataURL('image/png') });
      $('#gangCountBadge').textContent = state.gangItems.length;
      showToast('أُضيف إلى لوحة التجميع (Gang Sheet) ✓');
    };
    $('#saveHistoryBtn').onclick = () => {
      state.history.unshift({
        id: state.currentTemplate.id,
        title: state.currentTemplate.title,
        method: state.currentTemplate.method,
        date: new Date().toLocaleString('ar-SA'),
        dataUrl: $('#studioCanvas').toDataURL('image/png')
      });
      localStorage.setItem('moinfo_history', JSON.stringify(state.history.slice(0, 30)));
      showToast('تم الحفظ في السجل ✓');
    };
    $('#copyPromptBtn').onclick = async () => {
      try { await navigator.clipboard.writeText($('#aiPromptOutput').textContent); showToast('تم نسخ البرومبت'); }
      catch { showToast('حدّد البرومبت وانسخه يدوياً'); }
    };

    $('#gangGap').oninput = drawGangSheet;
    if ($('#gangRepeat')) $('#gangRepeat').onchange = drawGangSheet;
    if ($('#gangMarks')) $('#gangMarks').onchange = drawGangSheet;
    $('#autoNestBtn').onclick = () => { drawGangSheet(); showToast('تم الترتيب التلقائي للوحة ⚡'); };
    $('#clearGangBtn').onclick = () => { state.gangItems = []; drawGangSheet(); };
    $('#downloadGangBtn').onclick = () => {
      const a = document.createElement('a');
      a.download = `moinfo-gang-${$('#gangSize').value}.png`;
      a.href = $('#gangCanvas').toDataURL('image/png');
      a.click();
      showToast('تم تحميل لوحة التجميع PNG');
    };
    $('#clearHistoryBtn').onclick = () => { state.history = []; localStorage.setItem('moinfo_history', '[]'); renderHistory(); };

    $('#themeToggleBtn').onclick = () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('moinfo_settings', JSON.stringify(state.settings));
      applySettings();
    };
    $('#openSettingsBtn').onclick = () => {
      $('#setProvider').value = state.settings.provider || 'local';
      $('#setApiKey').value = state.settings.apiKey || '';
      $('#setDefaultDpi').value = state.settings.defaultDpi || '300';
      $('#settingsModal').classList.add('open');
    };
    $('#closeSettingsBtn').onclick = () => $('#settingsModal').classList.remove('open');
    $('#saveSettingsBtn').onclick = () => {
      state.settings.brandName = 'moinfo';
      state.settings.provider = $('#setProvider').value;
      delete state.settings.apiKey; // never persist API keys in the browser
      state.settings.defaultDpi = $('#setDefaultDpi').value;
      localStorage.setItem('moinfo_settings', JSON.stringify(state.settings));
      applySettings();
      $('#settingsModal').classList.remove('open');
      showToast('تم حفظ الإعدادات');
    };

    window.moinfoState = state;
    window.moinfoGetStudioSize = getStudioSizeMm;
    window.moinfoRenderCanvas = renderCanvas;
    window.moinfoShowToast = showToast;
    window.moinfoFireConfetti = fireConfetti;
    window.moinfoOpenStudio = openStudio;
    window.moinfoCloseStudio = closeStudio;

    applySettings();
    renderTemplates();
