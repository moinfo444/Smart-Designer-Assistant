# moinfo AI Studio

منصة **moinfo AI Studio** جاهزة للنشر المباشر على **GitHub** دون أي تعقيدات (ملفات المشروع موضوعة في الجذر مباشرة مع `index.html` و`.nojekyll` ومسارات `GitHub Actions` محسّنة).

## النشر المباشر على GitHub Pages (أسهل طريقة — 3 خطوات)
1. أنشئ مستودعاً جديداً على **GitHub** وارفع جميع ملفات ومجلدات هذا الـ ZIP **مباشرة في جذر المستودع** (بدون مجلد إضافي حولها).
2. ادخل إلى **Settings → Pages**.
3. اختر **Build and deployment → Source**:
   - **GitHub Actions** (ينشر مجلد `frontend/` تلقائياً على فرع `main` أو `master`)
   - **أو** اختر **Deploy from a branch** (`main` / `/ (root)`) — يعمل مباشرة بفضل ملف `index.html` و`.nojekyll` في الجذر!

> **ربط الخلفية (اختياري):** إذا نشرت خادم `FastAPI` على Render أو غيره، أضف متغيراً باسم `MOINFO_API_BASE` في `Settings → Secrets and variables → Actions → Variables` وقيمته رابط الخادم (مثل `https://moinfo-ai-studio.onrender.com`).

## نشر الخلفية (Python FastAPI) على Render
1. من حسابك في **Render** اختر **New → Blueprint** واربطه بنفس مستودع GitHub.
2. سيقرأ Render ملف `render.yaml` و`Dockerfile` تلقائياً على الخطة المجانية (`plan: free`) دون الحاجة لإعداد قاعدة بيانات مدفوعة.

## التشغيل المحلي
```bash
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```
ثم افتح المتصفح على `http://localhost:8000`.

للمزيد من التفاصيل التقنية راجع **`README_AR.md`**.

## الحقوق
© 2026 جميع الحقوق محفوظة — **محمد عيد الحميد حسن** · `moinfo444@gmail.com`
