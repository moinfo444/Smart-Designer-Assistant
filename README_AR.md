# moinfo AI Studio — استوديو التصميم والطباعة الاحترافي

منصة ويب متكاملة تضم **93 قالباً جاهزاً** لتقنيات **DTF / UV DTF / Sublimation**، مع واجهة عربية (خط **Cairo Variable** مستضاف محلياً بصيغة WOFF2)، مساحة عمل مقسّمة، محرر طبقات، تصدير احترافي لبرامج RIP، وخادم **FastAPI** آمن.

---

## ✨ أبرز المزايا

### الواجهة وتجربة المستخدم
- **هوية بصرية جديدة «Velvet Noir & Aurora»** (`frontend/css/theme.css`): بنفسجي عميق، نعناعي، ووردي بدلاً من البرتقالي/Aزرق القديم، مع إعادة تعيين متغيرات CSS للواجهة كاملة دون المساس بألوان القوالب المطبوعة.
- **تكيّف تلقائي كامل مع الجهاز والمتصفح** (`frontend/js/adaptive.js` + `frontend/css/adaptive.css`): يكشف سطح المكتب/التابلت/الموبايل، الاتجاه، اللمس، محرك المتصفح، وقوة الجهاز عبر `matchMedia` و`userAgentData`، ويضبط التخطيط وأحجام الأزرار والشريط السفلي والتكبير والمعالجة تلقائياً **بدون أي اختيار يدوي**.
- **تنويع حقيقي لمخرجات الذكاء الاصطناعي** (`backend/app/ai_styles.py`): 16 اتجاهاً فنياً مختلفاً (تصوير تحريري، نيون، متجه مسطّح، إيزومتري، ألوان مائية، ريترو، غرافيتي، فخامة، بوب آرت، زخرفة عربية، ريسوغراف...) مع لوحة ألوان وإضاءة وتكوين وبذرة `seed` عشوائية لكل تنويع، وتجنّب تكرار الاتجاهات الأخيرة. يمكن توليد 1–4 تنويعات بضغطة واحدة واختيار المفضّل من شريط المعاينة، أو تثبيت اتجاه فني محدد من القائمة.
- **فصل CSS/JS** (`frontend/css/`, `frontend/js/`) لتحسين التخزين المؤقت وسرعة التحميل، مع الحفاظ على جميع معرّفات DOM الأصلية ومنطق الاستوديو القديم.
- **خط Cairo Variable** عربي + لاتيني (WOFF2، ~65 KB) مستضاف محلياً دون اعتماد على Google Fonts.
- **Split Workspace**: شريط أدوات جانبي، منطقة معاينة مركزية بالتكبير والتحريك (Zoom & Pan)، ولوحة محرر طبقات على اليمين.
- **مقارنة قبل / بعد** بمنزلق تفاعلي.
- **محرر طبقات بـ Fabric.js 5.3** (مستضاف محلياً): إضافة نص/أشكال/صور، ترتيب الطبقات، الشفافية، تراجع/إعادة (Undo/Redo)، تصدير PNG/SVG.
- **شريط تقدم حقيقي** لكل عملية توليد أو معالجة أو رفع، مع إشعارات واضحة لضعف/انقطاع الإنترنت أو استنفاد رصيد التوليد أو تجاوز معدل الطلبات.
- **شريط تنقل سفلي ثابت** للهواتف والأجهزة اللوحية مع رفع صورة بلمسة واحدة وفتح الاستوديو مباشرة.

### الخادم والأمان
- **توليد AI عبر الخادم فقط**: `/api/generate-ai` يقرأ المفاتيح من متغيرات البيئة (`OPENAI_API_KEY`, `HUGGINGFACE_API_KEY`, `STABILITY_API_KEY`) ولا تُرسل أبداً إلى المتصفح.
- **حسابات JWT** (`bcrypt` لتجزئة كلمات المرور) لحفظ التصاميم والمفضلات ومهارات GitHub سحابياً في **SQLite** محلياً أو **PostgreSQL** في الإنتاج.
- **رصيد توليد** لكل باقة (Free / Pro) مع فحص الرصيد قبل استدعاء المزوّدات المدفوعة.
- **تحديد معدل الطلبات** (Rate Limiting) على مستوى IP لكل من المسارات العامة والتوليد.
- **مهام غير متزامنة** (`BackgroundTasks`، مع دعم اختياري لـ Celery + Redis) لعمليات المعالجة الثقيلة 300–600 DPI، مع نقطة استعلام عن التقدم `/api/jobs/{id}`.

### الإنتاج والطباعة (RIP)
| الميزة | المحرك | المخرجات |
|---|---|---|
| عزل الخلفية الذكي | `danielgatis/rembg` (ONNX U2Net) | PNG شفاف |
| رفع الدقة 4× وترميم الحواف | `xinntao/Real-ESRGAN` | PNG عالي الدقة |
| تحويل إلى متجه متعدد الألوان | `visioncortex/vtracer` | SVG حقيقي |
| ملفات التطريز | `EmbroidePy/pyembroidery` | DST / PES / EXP / JEF / VP3 |
| قناة الأبيض + White Choke | Pillow + ReportLab | PDF + TIFF متعدد الطبقات بقناة Spot White (W) لـ Maintop / RIIN / PhotoPrint |
| معاينات واقعية | Pillow + إمكانية إضافة صور فوتوغرافية في `frontend/assets/mockups/` | تيشيرت، هودي، كوب، تمبلر، زجاجة عطر، علبة هدايا، بوكس 3D، بوستر |

> محركات التعلم العميق الثقيلة اختيارية في `backend/requirements-graphics.txt` حتى يبقى النشر على الباقات المجانية خفيفاً؛ عند غياب أي محرك تُعرض رسالة عربية واضحة بدل نتيجة وهمية.

---

## 🚀 التشغيل المحلي

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate | Linux/macOS: source .venv/bin/activate
pip install -r backend/requirements.txt
cp .env.example .env      # عدّل JWT_SECRET ومفاتيح المزوّدين
uvicorn backend.main:app --reload --port 8000
```

افتح `http://localhost:8000`، وصفحة التوثيق التفاعلية على `http://localhost:8000/docs`.

لتثبيت محركات الإنتاج الكاملة (GPU/VPS):

```bash
pip install -r backend/requirements-graphics.txt
# حمّل أوزان Real-ESRGAN (realesrgan_x4plus.pth) ثم اضبط MOINFO_ESRGAN_WEIGHTS
```

### الاختبارات
```bash
python -m pytest backend/tests -q
for f in frontend/js/*.js; do node --check "$f"; done
```

---

## 🔐 تهيئة المتغيرات والأمان

انسخ `.env.example` إلى `.env` واملأ على الأقل:

- `JWT_SECRET`: سلسلة عشوائية لا تقل عن 48 حرفاً (`python -c "import secrets; print(secrets.token_urlsafe(48))"`).
- `OPENAI_API_KEY` / `HUGGINGFACE_API_KEY` / `STABILITY_API_KEY`: مفاتيح الخادم (اختياري؛ عند غيابها يُستخدم الوضع المجاني).
- `ALLOWED_ORIGINS`: نطاق موقعك فقط لمنع الطلبات العابرة للنطاقات.
- `DATABASE_URL`: `sqlite:///./data/moinfo.db` محلياً، أو رابط PostgreSQL في الإنتاج.

**لا ترفع ملف `.env` إلى GitHub** (مُستثنى في `.gitignore`).

---

## 📦 النشر على GitHub

> **مهم بخصوص وجود `index.html` داخل مجلد `frontend/`:** لا تنقل الصفحة إلى جذر المستودع.  
> خادم FastAPI يقرأ `frontend/index.html` تلقائياً عبر `StaticFiles(directory="../frontend", html=True)` في `backend/main.py` ويقدّمه على `/` مباشرة.  
> GitHub itself هو استضافة كود فقط، لذا **لا يكفي GitHub Pages وحده** لتشغيل التطبيق لأن واجهته تعتمد على `/api/*` (التوليد، الحسابات، المهام، التصدير). الطريقة الكاملة: **GitHub للمستودع + Render/VPS لتشغيل الخادم**.

### 1) رفع المشروع إلى GitHub (من داخل مجلد `moinfo-ai-studio` فقط)
في PowerShell داخل مجلد المشروع (وليس مجلد المساحة الأعلى الذي يحتوي مشاريع أخرى):

```powershell
git init
git status                 # تأكد أنه لا يوجد .env أو data/ أو مفاتيح في القائمة
git add .
git commit -m "moinfo AI Studio v3: secure backend, split workspace, RIP production"
git branch -M main
git remote add origin https://github.com/<YOUR_USER>/<YOUR_REPO>.git
git push -u origin main
```

أنشئ المستودع أولاً على <https://github.com/new> باسم `<YOUR_REPO>` **دون** إضافة README أو .gitignore من GitHub حتى لا يحدث تعارض عند الدفع. ملف `.gitignore` يستبعد تلقائياً `.env` و`data/` و`*.db`.

### 2) تشغيل الموقع فعلياً (موصى به: Render)
1. افتح <https://dashboard.render.com> → **New → Blueprint** → اربط مستودع GitHub. سيتعرف Render تلقائياً على `render.yaml` في جذر المستودع ويشغّل Docker + PostgreSQL.
2. في **Environment** أضف مفاتيح المزوّدين إن توفرت (`OPENAI_API_KEY` / `HUGGINGFACE_API_KEY` / `STABILITY_API_KEY`)، واضبط `ALLOWED_ORIGINS` على رابط Render النهائي مثل `https://moinfo-ai-studio.onrender.com`.
3. بعد اكتمال البناء افتح الرابط؛ ستجد `frontend/index.html` معروضاً على `/` وواجهة API على `/docs`، وتأكد من `/api/health`.

### 3) بديل: عرض الواجهة فقط على GitHub Pages
أضفنا `.github/workflows/pages.yml` الذي ينشر **مجلد `frontend/` مباشرة** (يحل مشكلة كون `index.html` داخل مجلد دون نقله للجذر):
1. في GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. **Settings → Secrets and variables → Actions → Variables → New repository variable** باسم `MOINFO_API_BASE` وقيمتها رابط خادم FastAPI المنشور (مثلاً `https://moinfo-ai-studio.onrender.com`) لكي تعمل طلبات `/api/*` من الصفحة الثابتة.
3. عند كل دفع إلى `main` يُنشر المجلد على `https://<YOUR_USER>.github.io/<YOUR_REPO>/`.

> بدون خادم FastAPI ستعمل القوالب والمعاينة والتصدير المحلي فقط، ولن تعمل ميزات الذكاء الاصطناعي والحسابات والإنتاج.

يتولّى `.github/workflows/ci.yml` فحص صياغة كل ملفات JS وتشغيل `pytest` عند كل دفع، ويتولّى `deploy.yml` بناء صورة Docker ونشرها على `ghcr.io` بالإضافة إلى النشر/النسخ الاحتياطي على VPS.

---

## 🌐 النشر على Render أو Railway أو VPS

### Render (الأسرع)
1. اربط المستودع بـ **Render** → **New Web Service** → سيتعرف تلقائياً على `render.yaml`.
2. أضف مفاتيح API في لوحة **Environment** (خيار `sync: false`) واضبط `ALLOWED_ORIGINS` على نطاقك.
3. أضف نطاقك الخاص من **Settings → Custom Domains** وفعّل SSL المجاني (يُissued تلقائياً)، ثم حدّث `ALLOWED_ORIGINS`.
4. تُدار قاعدة البيانات عبر `moinfo-db` (PostgreSQL) وتُؤخذ نسخة احتياطية تلقائية يومياً من Render.

### Railway
1. **New Project → Deploy from GitHub Repo**.
2. أضف خدمة **PostgreSQL** واربط `DATABASE_URL` تلقائياً.
3. أضف المتغيرات من `.env.example`، ثم من **Settings → Domains** أضف نطاقك الخاص.

### VPS (Docker Compose + نطاق خاص)
```bash
git clone https://github.com/<YOUR_USER>/<YOUR_REPO>.git /opt/moinfo-studio
cd /opt/moinfo-studio
cp .env.example .env && nano .env
docker compose up -d --build
```
ضع **Nginx + Certbot** أمام المنفذ `8000` لتفعيل HTTPS والنطاق الخاص، ثم فعّل النسخ الاحتياطي اليومي:

```bash
crontab -e
# 0 3 * * * cd /opt/moinfo-studio && MOINFO_DATA_DIR=/opt/moinfo-studio/data BACKUP_DIR=/opt/moinfo-studio/backups sh scripts/backup.sh
```
أو اترك خدمة `backup` في `docker-compose.yml` تعمل تلقائياً كل 24 ساعة مع الاحتفاظ بآخر 14 نسخة. عند تفعيل أسرار `VPS_HOST` / `VPS_USER` / `VPS_SSH_KEY` في GitHub Actions، يُنفّذ النشر والنسخ الاحتياطي اليومي (03:00 UTC) تلقائياً.

---

## 📁 بنية المشروع

```
frontend/
  index.html                 # الواجهة المعيارية المولّدة (scripts/build_frontend.py)
  css/{legacy,tokens,workspace}.css
  js/{data,legacy-app,api,layers,workspace,app}.js
  assets/fonts/              # Cairo Variable WOFF2
  vendor/fabric.min.js       # محرر الطبقات (محلي)
backend/
  main.py                    # نقطة الدخول + 93 قالباً + معالجة الصور
  app/{config,db,security,jobs,ai_proxy,graphics,templates_data}.py
  app/routers/{auth,designs,skills,production}.py
  requirements.txt / requirements-graphics.txt
  tests/test_api.py
scripts/{build_frontend,split_frontend,extract_templates,verify_ids,backup.sh}
.github/workflows/{ci,deploy}.yml
Dockerfile / docker-compose.yml / render.yaml / .env.example
```

## 📡 أهم نقاط API

| المسار | الوصف |
|---|---|
| `GET /api/health` | حالة الخادم وعدد القوالب والمزوّدين المفعّلين |
| `GET /api/templates` | قائمة القوالب الـ 93 (تصفية بـ `method`) |
| `POST /api/prompt-builder` | بناء برومبت احترافي حسب المقاس وDPI |
| `POST /api/process-image` | معالجة فورية (bw / extract / pop / puff / spot-white) |
| `GET /api/ai/styles` | قائمة الاتجاهات الفنية الـ 16 للتنويع التلقائي |
| `POST /api/generate-ai` | وكيل التوليد الآمن (يتطلب JWT، يخصم الرصيد، Rate Limit، يدعم `style` و`variations` و`diversity`) |
| `POST /api/auth/register`, `/api/auth/login`, `/api/auth/me` | الحسابات |
| `GET/POST /api/designs`, `/api/favorites`, `/api/skills` | مزامنة سحابية |
| `POST /api/production/submit`, `GET /api/jobs/{id}` | مهام الإنتاج غير المتزامنة |
| `POST /api/production/mockup` | توليد معاينة Mockup |

---

© 2026 محمد عيد الحميد حسن — **moinfo** | للتواصل: [moinfo444@gmail.com](mailto:moinfo444@gmail.com)
