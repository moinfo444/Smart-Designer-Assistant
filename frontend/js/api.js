/* moinfo AI Studio — Secure API client, real progress & status notifications */
(function () {
  'use strict';

  const TOKEN_KEY = 'moinfo_jwt';
  const API_BASE = String(window.MOINFO_API_BASE || '').replace(/\/+$/, '');
  const $ = (s) => document.querySelector(s);

  const ui = {
    progressEl: null,
    fillEl: null,
    labelEl: null,
    noticeEl: null,
    noticeTimer: null,

    init() {
      this.progressEl = $('#globalProgress');
      this.fillEl = $('#globalProgressFill');
      this.labelEl = $('#globalProgressLabel');
      this.noticeEl = $('#statusNotice');
      const close = $('#statusNoticeClose');
      if (close) close.onclick = () => this.hideNotice();

      window.addEventListener('online', () => {
        this.updateNetPill(true);
        this.hideNotice();
      });
      window.addEventListener('offline', () => {
        this.updateNetPill(false);
        this.showNotice({
          type: 'error',
          icon: '📡',
          title: 'ضعف أو انقطاع الاتصال بالإنترنت',
          text: 'تُحفظ تصاميمك محلياً وستُزامَن مع السحابة عند عودة الاتصال. التوليد بالذكاء الاصطناعي يتطلب اتصالاً بالخادم.',
          actionLabel: 'إعادة المحاولة',
          onAction: () => window.location.reload()
        });
      });
      this.updateNetPill(navigator.onLine);
    },

    updateNetPill(online) {
      const pill = $('#netStatusPill');
      if (!pill) return;
      pill.textContent = online ? '● متصل' : '● غير متصل';
      pill.classList.toggle('online', online);
      pill.classList.toggle('offline', !online);
    },

    startProgress(label) {
      if (!this.progressEl) return;
      this.progressEl.hidden = false;
      this.fillEl.style.width = '8%';
      this.labelEl.textContent = label || 'جاري المعالجة...';
    },

    setProgress(pct, label) {
      if (!this.progressEl) return;
      this.fillEl.style.width = Math.max(0, Math.min(100, Math.round(pct))) + '%';
      if (label) this.labelEl.textContent = label;
    },

    endProgress() {
      if (!this.progressEl) return;
      this.setProgress(100);
      setTimeout(() => {
        if (this.progressEl) this.progressEl.hidden = true;
      }, 450);
    },

    showNotice({ type = 'warn', icon = '⚠️', title = '', text = '', actionLabel = '', onAction = null, duration = 0 }) {
      if (!this.noticeEl) return;
      clearTimeout(this.noticeTimer);
      this.noticeEl.className = 'status-notice' + (type === 'error' ? ' error' : type === 'info' ? ' info' : '');
      this.noticeEl.hidden = false;
      $('#statusNoticeIcon').textContent = icon;
      $('#statusNoticeTitle').textContent = title;
      $('#statusNoticeText').textContent = text;
      const action = $('#statusNoticeAction');
      action.textContent = actionLabel || '';
      action.hidden = !actionLabel;
      action.onclick = onAction || null;
      if (duration > 0) this.noticeTimer = setTimeout(() => this.hideNotice(), duration);
    },

    hideNotice() {
      if (this.noticeEl) this.noticeEl.hidden = true;
    }
  };

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
  }
  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch { /* storage disabled */ }
  }

  function describeError(status, payload) {
    const detail = (payload && (payload.detail || payload.message)) || '';
    if (status === 401) {
      setToken('');
      return {
        title: 'انتهت جلسة الحساب',
        text: 'سجّل الدخول مجدداً لمتابعة حفظ تصاميمك ورصيد التوليد.',
        message: detail || 'يرجى تسجيل الدخول'
      };
    }
    if (status === 402 || status === 429) {
      return {
        title: status === 402 ? 'انتهى رصيد التوليد' : 'تم تجاوز معدل الطلبات',
        text: status === 402
          ? 'رصيدك المجاني أو مدفوع الاستخدام استُنفد. ترقّ إلى باقة أعلى أو أضف رصيداً من لوحة الحساب.'
          : 'الخادم يحدّد معدل الطلبات لحماية الخدمة. انتظر قليلاً ثم أعد المحاولة.',
        message: detail || 'حدّ الاستخدام'
      };
    }
    if (status === 503) {
      return {
        title: 'مفتاح API غير مهيّأ على الخادم',
        text: 'لم يُضبط مفتاح مزوّد الذكاء الاصطناعي في متغيرات البيئة، أو أن المزوّد مؤقتاً غير متاح.',
        message: detail || 'الخدمة غير متاحة مؤقتاً'
      };
    }
    if (status === 0) {
      return {
        title: 'تعذّر الوصول إلى الخادم',
        text: 'تحقّق من اتصال الإنترنت أو من حالة الخادم، ثم أعد المحاولة.',
        message: 'خطأ في الشبكة'
      };
    }
    return {
      title: 'حدث خطأ في الطلب',
      text: typeof detail === 'string' ? detail : 'حاول مرة أخرى أو تغيّر الإعدادات.',
      message: typeof detail === 'string' ? detail : `خطأ ${status}`
    };
  }

  async function request(path, { method = 'GET', body = null, json = null, auth = true, onProgress = null } = {}) {
    if (!navigator.onLine && method !== 'GET') {
      ui.updateNetPill(false);
      const e = new Error('لا يوجد اتصال بالإنترنت');
      e.status = 0;
      throw e;
    }
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(method, API_BASE + path, true);
      if (auth && getToken()) xhr.setRequestHeader('Authorization', 'Bearer ' + getToken());
      if (json !== null) xhr.setRequestHeader('Content-Type', 'application/json');
      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) onProgress(Math.round((ev.loaded / ev.total) * 85));
        };
      }
      xhr.onload = () => {
        let data = null;
        try { data = JSON.parse(xhr.responseText); } catch { data = xhr.responseText; }
        if (xhr.status >= 200 && xhr.status < 300) return resolve(data);
        const info = describeError(xhr.status, data);
        ui.showNotice({ type: 'error', icon: '⛔', title: info.title, text: info.text, duration: 7000 });
        const err = new Error(info.message);
        err.status = xhr.status;
        err.info = info;
        reject(err);
      };
      xhr.onerror = () => {
        const info = describeError(0, null);
        ui.updateNetPill(false);
        ui.showNotice({ type: 'error', icon: '📡', title: info.title, text: info.text, duration: 7000 });
        const err = new Error(info.message);
        err.status = 0;
        reject(err);
      };
      xhr.send(json !== null ? JSON.stringify(json) : body);
    });
  }

  async function pollJob(jobId, onTick) {
    const deadline = Date.now() + 180000;
    while (Date.now() < deadline) {
      const job = await request('/api/jobs/' + encodeURIComponent(jobId), { auth: false });
      if (onTick) onTick(job);
      if (job.status === 'done') return job.result;
      if (job.status === 'failed') throw new Error(job.error || 'فشلت المعالجة في الخلفية');
      await new Promise((r) => setTimeout(r, 1200));
    }
    throw new Error('انتهت مهلة انتظار المعالجة');
  }

  function hideVariants() {
    const strip = $('#aiVariantsStrip');
    if (strip) strip.hidden = true;
  }

  function renderVariants(variants) {
    const strip = $('#aiVariantsStrip');
    if (!strip) return;
    strip.innerHTML = '';
    strip.hidden = false;
    window.moinfoAiVariants = variants;
    variants.forEach((v, i) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'variant-card' + (i === 0 ? ' active' : '');
      const img = document.createElement('img');
      img.src = v.url;
      img.alt = v.label_ar;
      const label = document.createElement('span');
      label.textContent = v.label_ar;
      card.append(img, label);
      card.onclick = () => {
        strip.querySelectorAll('.variant-card').forEach((c) => c.classList.remove('active'));
        card.classList.add('active');
        window.moinfoApplyVariant?.(v);
      };
      strip.appendChild(card);
    });
  }

  const api = {
    ui,
    getToken,
    setToken,
    request,

    async health() {
      return request('/api/health', { auth: false });
    },

    async register(name, email, password) {
      const data = await request('/api/auth/register', {
        method: 'POST', auth: false,
        json: { name, email, password }
      });
      setToken(data.access_token);
      return data;
    },

    async login(email, password) {
      const data = await request('/api/auth/login', {
        method: 'POST', auth: false,
        json: { email, password }
      });
      setToken(data.access_token);
      return data;
    },

    async me() {
      if (!getToken()) return null;
      return request('/api/auth/me');
    },

    async account() {
      if (!getToken()) return null;
      return request('/api/account');
    },

    async getAiStyles() {
      return request('/api/ai/styles', { auth: false });
    },

    async generateAI({
      prompt, provider = 'online-free', template_id = '', text = '',
      style = 'auto', variations = 1, diversity = true
    }) {
      const count = Math.max(1, Math.min(4, Number(variations) || 1));
      ui.startProgress(count > 1 ? `جاري توليد ${count} تنويعات فنية مختلفة...` : 'جاري التوليد عبر الخادم الآمن...');
      try {
        const step = (p, label) => ui.setProgress(15 + p * 0.7, label);
        const data = await request('/api/generate-ai', {
          method: 'POST', auth: true,
          json: { prompt, provider, template_id, text, style, variations: count, diversity },
          onProgress: (p) => step(p, 'جاري إرسال الطلب...')
        });
        step(0.6, 'جاري استلام التصاميم المولّدة...');
        const result = data.job_id
          ? await pollJob(data.job_id, (job) => {
              step(job.progress || 0.7, job.message || 'جاري المعالجة في الخلفية...');
            })
          : data;

        const asUrl = (s) => (s && !s.startsWith('data:')) ? `data:image/png;base64,${s}` : s;
        const variants = (result.variants || []).map((v) => ({
          url: asUrl(v.image_data),
          style_id: v.style_id || '',
          label_ar: v.label_ar || 'تنويع',
          seed: v.seed
        }));
        const primary = result.image_url || (variants[0] && variants[0].url) || asUrl(result.image_data);
        if (!primary) throw new Error('استجابة غير متوقعة من خادم التوليد');
        if (variants.length > 1) renderVariants(variants);
        else hideVariants();
        return primary;
      } finally {
        ui.endProgress();
      }
    },

    async processImage(formData, onProgress) {
      ui.startProgress('جاري معالجة الصورة...');
      try {
        const data = await request('/api/process-image', {
          method: 'POST', auth: false, body: formData,
          onProgress: (p) => ui.setProgress(p, 'جاري رفع الصورة ومعالجتها...')
        });
        return data;
      } finally {
        ui.endProgress();
      }
    },

    async submitProductionJob(formData, onProgress) {
      ui.startProgress('جاري تجهيز ملف الإنتاج...');
      try {
        const data = await request('/api/production/submit', {
          method: 'POST', auth: true, body: formData,
          onProgress: (p) => ui.setProgress(p, 'جاري رفع الملف للخادم...')
        });
        return await pollJob(data.job_id, (job) => {
          ui.setProgress(20 + (job.progress || 0) * 75, job.message || 'جاري المعالجة...');
        });
      } finally {
        ui.endProgress();
      }
    },

    async saveDesign(payload) {
      return request('/api/designs', { method: 'POST', json: payload });
    },

    async listDesigns() {
      return request('/api/designs');
    },

    async toggleFavorite(id) {
      return request('/api/designs/' + encodeURIComponent(id) + '/favorite', { method: 'POST' });
    },

    async listSkills() {
      return request('/api/skills');
    },

    async getFavorites() {
      if (!getToken()) return { favorites: [] };
      return request('/api/favorites');
    },

    async syncFavorite(templateId, add) {
      if (!getToken()) return null;
      return request('/api/favorites/' + encodeURIComponent(templateId) + '?add=' + (add ? 'true' : 'false'), {
        method: 'POST'
      });
    },

    async capabilities() {
      return request('/api/production/capabilities', { auth: false });
    },

    async mockup(formData) {
      const host = window.location.hostname || '';
      const isStaticHost = host.endsWith('github.io') || window.location.protocol === 'file:' || !host;
      if (isStaticHost && !(window.MOINFO_API_BASE && window.MOINFO_API_BASE.trim())) {
        throw new Error('STATIC_HOST');
      }
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', apiUrl('/api/production/mockup'), true);
        xhr.responseType = 'blob';
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve(URL.createObjectURL(xhr.response));
          else reject(new Error('BACKEND_MOCKUP_UNAVAILABLE'));
        };
        xhr.onerror = () => reject(new Error('BACKEND_MOCKUP_UNAVAILABLE'));
        xhr.send(formData);
      });
    }
  };

  window.moinfoApi = api;
  window.moinfoUi = ui;
  document.addEventListener('DOMContentLoaded', () => ui.init());
})();
