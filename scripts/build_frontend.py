"""Build the modular index.html from the original monolithic file (run once)."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
base = root / "frontend"
source = root / "scripts" / "original-index.html"
if not source.exists():
    source = base / "index.html"
lines = source.read_text(encoding="utf-8").splitlines()

panels = "\n".join(lines[772:1196])
studio_controls = "\n".join(lines[1209:1353])
right_col = "\n".join(lines[1354:1391])
settings_modal = "\n".join(lines[1397:1437])

# Split the original right column into preview stage / action bar + export + prompt
marker = '<div class="action-bar">'
idx = right_col.index(marker)
# remove the opening <div> of original right column and closing </div> of grid
preview_stage = right_col.split("\n", 1)[1][:idx].strip()
rest_of_right = right_col[idx:]
# strip the final closing </div> (grid close) if present
if rest_of_right.rstrip().endswith("</div>\n        </div>"):
    rest_of_right = rest_of_right.rstrip()[: -len("</div>")].rstrip()

# Expand realistic mockup options in studio controls
studio_controls = studio_controls.replace(
    '                <option value="poster">إطار بوستر</option>',
    '                <option value="hoodie">هودي فوتوغرافي</option>\n'
    '                <option value="tumbler">تمبلر 360°</option>\n'
    '                <option value="perfume">زجاجة عطر</option>\n'
    '                <option value="giftbox">علبة هدايا</option>\n'
    '                <option value="box3d">بوكس ثلاثي الأبعاد</option>\n'
    '                <option value="poster">إطار بوستر</option>',
)

# AI diversity controls: automatic style rotation + variation count
studio_controls = studio_controls.replace(
    '            <button class="btn btn-primary" id="aiGenerateOnlineBtn"',
    '            <div class="ai-controls-row">\n'
    '              <div>\n'
    '                <label for="aiStyleSelect">اتجاه التصميم الفني</label>\n'
    '                <select id="aiStyleSelect"><option value="auto">✨ تنويع تلقائي ذكي (مختلف كل مرة)</option></select>\n'
    '              </div>\n'
    '              <div>\n'
    '                <label for="aiVariationsCount">عدد التنويعات في الضغطة</label>\n'
    '                <select id="aiVariationsCount">\n'
    '                  <option value="1">تصميم واحد</option>\n'
    '                  <option value="2">تنويعان مختلفان</option>\n'
    '                  <option value="3" selected>3 تنويعات مختلفة</option>\n'
    '                  <option value="4">4 تنويعات مختلفة</option>\n'
    '                </select>\n'
    '              </div>\n'
    '            </div>\n'
    '            <button class="btn btn-primary" id="aiGenerateOnlineBtn"',
    1,
)

# Settings modal: hide raw API key field (server-side keys only), add security box
settings_modal = settings_modal.replace(
    '<div class="control-group">\n          <label>مفتاح API (اختياري)</label>\n          <input type="password" id="setApiKey" placeholder="sk-..." />\n        </div>',
    '<input type="hidden" id="setApiKey" value="" />\n'
    '        <div class="info-card server-keys-note">\n'
    '          <strong>🔐 مفاتيح API على الخادم فقط</strong>\n'
    '          <p>لم تعد المفاتيح تُحفظ في المتصفح. تُدار عبر متغيرات البيئة في الخادم '
    '(<code>OPENAI_API_KEY</code> / <code>HUGGINGFACE_API_KEY</code> / <code>STABILITY_API_KEY</code>) '
    'ويتم التوليد عبر نقطة <code>/api/generate-ai</code> مع تحديد معدّل الطلبات.</p>\n'
    '          <div id="accountStatus" class="account-status"></div>\n'
    '        </div>',
)

panels = panels.replace(
    '    </nav>',
    '      <button class="tab-btn" data-tab="production">⚙ الإنتاج الاحترافي (Vector / تطريز / DPI)</button>\n    </nav>',
    1,
)

html = f'''<!DOCTYPE html>
<html lang="ar" dir="rtl" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#07111f" />
  <meta name="description" content="moinfo AI Studio — استوديو تصميم احترافي لـ DTF / UV DTF / Sublimation مع محرر طبقات وتصدير جاهز للطباعة" />
  <title>moinfo — AI Design Studio (93 قالباً احترافياً)</title>
  <link rel="preload" href="assets/fonts/cairo-arabic-variable.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="css/legacy.css" />
  <link rel="stylesheet" href="css/tokens.css" />
  <link rel="stylesheet" href="css/theme.css" />
  <link rel="stylesheet" href="css/workspace.css" />
  <link rel="stylesheet" href="css/adaptive.css" />
</head>
<body>
  <canvas id="bgParticles"></canvas>
  <button class="scroll-top-btn" id="scrollTopBtn" title="العودة للأعلى">↑</button>

  <header class="app-header">
    <div class="header-inner">
      <div class="brand">
        <div class="brand-logo">mi</div>
        <div class="brand-title">
          <strong id="brandNameDisplay">moinfo</strong>
          <span id="brandSubDisplay">moinfo AI Studio — DTF • UV DTF • Sublimation</span>
        </div>
      </div>
      <div class="header-actions">
        <span class="net-pill" id="deviceAutoBadge" title="التكيّف التلقائي مع الجهاز">⌁ تكيّف تلقائي</span>
        <span class="net-pill" id="netStatusPill" title="حالة الاتصال">● متصل</span>
        <span class="credit-pill" id="creditPill" title="رصيد التوليد">—</span>
        <button class="btn btn-sm" id="authBtn">دخول / حساب</button>
        <button class="btn btn-sm" id="themeToggleBtn">☀ الوضع الفاتح</button>
        <button class="btn btn-sm" id="openSettingsBtn">⚙ الإعدادات</button>
      </div>
    </div>
    <div class="progress-track" id="globalProgress" hidden>
      <div class="progress-fill" id="globalProgressFill"></div>
      <span class="progress-label" id="globalProgressLabel">جاري المعالجة...</span>
    </div>
  </header>

  <div class="status-notice" id="statusNotice" role="status" aria-live="polite" hidden>
    <div class="status-notice-icon" id="statusNoticeIcon">⚠️</div>
    <div class="status-notice-body">
      <strong id="statusNoticeTitle"></strong>
      <p id="statusNoticeText"></p>
    </div>
    <button class="status-notice-action" id="statusNoticeAction"></button>
    <button class="status-notice-close" id="statusNoticeClose" aria-label="إغلاق">✕</button>
  </div>

  <main class="container">
{panels}

    <!-- Production Tab -->
    <section id="tab-production" class="panel-section">
      <div class="info-card" style="margin-bottom:14px;">
        <h2>⚙ محرك الإنتاج الاحترافي على الخادم</h2>
        <p style="font-size:12.5px;color:var(--text-muted);">
          معالجة حقيقية غير متزامنة (Background Tasks / Celery) باستخدام نماذج مفتوحة المصدر:
          <strong>rembg</strong> لعزل الخلفية ONNX، <strong>Real-ESRGAN</strong> لرفع الدقة 4×،
          <strong>VTracer</strong> لتحويل إلى SVG متعدد الألوان، <strong>pyembroidery</strong> لتصدير DST/PES/EXP/JEF،
          وتصدير <strong>PDF + TIFF بقناة الأبيض Spot White</strong> لـ Maintop وRIIN وPhotoPrint.
        </p>
        <div id="prodCapabilities" class="capabilities-row"></div>
      </div>
      <div class="studio-grid">
        <div>
          <div class="control-group">
            <label>ارفع ملف التصميم (PNG / JPG / WebP)</label>
            <label class="upload-drop" for="prodFile">⬆ اختر صورة للمعالجة الاحترافية<input type="file" id="prodFile" accept="image/*" /></label>
          </div>
          <div class="control-group">
            <label>العملية</label>
            <select id="prodOperation">
              <option value="rembg">عزل خلفية ذكي (rembg ONNX)</option>
              <option value="upscale">رفع دقة 4× وترميم الحواف (Real-ESRGAN)</option>
              <option value="vectorize">تحويل إلى Vector SVG متعدد الألوان (VTracer)</option>
              <option value="embroidery">تصدير ملف تطريز (pyembroidery)</option>
              <option value="spot-white">إنتاج PDF + TIFF بقناة الأبيض Spot White</option>
              <option value="mockup">معاينة Mockup فوتوغرافي</option>
            </select>
          </div>
          <div class="row-2">
            <div class="control-group"><label>صيغة التطريز</label>
              <select id="prodFmt"><option>DST</option><option>PES</option><option>EXP</option><option>JEF</option><option>VP3</option></select>
            </div>
            <div class="control-group"><label>مضاعف التكبير</label>
              <select id="prodScale"><option value="2">2×</option><option value="4" selected>4×</option></select>
            </div>
          </div>
          <div class="row-2">
            <div class="control-group"><label>العرض (مم)</label><input type="number" id="prodWidthMm" value="300" min="10" max="3000" /></div>
            <div class="control-group"><label>الارتفاع (مم)</label><input type="number" id="prodHeightMm" value="400" min="10" max="3000" /></div>
          </div>
          <div class="row-2">
            <div class="control-group"><label>دقة DPI</label><select id="prodDpi"><option>300</option><option>600</option></select></div>
            <div class="control-group"><label>White Choke (px)</label><input type="number" id="prodChoke" value="1" min="0" max="4" /></div>
          </div>
          <div class="control-group">
            <label>نوع Mockup</label>
            <select id="prodMockupKind">
              <option value="tshirt">تيشيرت</option><option value="hoodie">هودي</option>
              <option value="mug">كوب</option><option value="tumbler">تمبلر</option>
              <option value="perfume">زجاجة عطر</option><option value="giftbox">علبة هدايا</option>
              <option value="box3d">بوكس ثلاثي الأبعاد</option><option value="poster">بوستر</option>
            </select>
          </div>
          <button class="btn btn-primary" id="prodRunBtn" style="width:100%;">🚀 تشغيل المعالجة على الخادم</button>
        </div>
        <div>
          <div class="preview-stage" id="prodResultStage">
            <div id="prodResult" style="min-height:340px;display:grid;place-items:center;color:var(--text-muted);font-size:13px;">
              ستظهر نتيجة المعالجة هنا بعد اكتمال المهمة
            </div>
            <div class="preview-meta" id="prodMeta"></div>
          </div>
          <div class="action-bar" id="prodDownloads"></div>
        </div>
      </div>
    </section>

  </main>

  <footer class="app-footer">
    <div>© 2026 جميع الحقوق محفوظة — <strong>محمد عيد الحميد حسن</strong> | <strong>moinfo</strong></div>
    <div>للتواصل: <a href="mailto:moinfo444@gmail.com">moinfo444@gmail.com</a></div>
  </footer>

  <!-- Split Workspace Studio Modal -->
  <div class="modal-backdrop" id="studioModal">
    <div class="modal modal-workspace">
      <div class="modal-header">
        <div>
          <h2 id="studioTitle">تشغيل القالب</h2>
          <span id="studioSubtitle" style="font-size:12px;color:var(--text-muted);"></span>
        </div>
        <div class="ws-header-tools">
          <button class="btn btn-sm" id="toggleLayersBtn" title="محرر الطبقات">🧩 الطبقات</button>
          <button class="btn btn-sm" id="closeStudioBtn">✕ إغلاق</button>
        </div>
      </div>
      <div class="modal-body ws-root">
        <div class="split-workspace" id="splitWorkspace">
          <aside class="ws-sidebar" aria-label="أدوات القالب">
            <div class="ws-tool-rail">
              <button class="tool-btn" id="wsQuickUploadBtn" title="رفع صورة بلمسة واحدة">⬆ رفع</button>
              <button class="tool-btn" id="wsQuickAiBtn" title="توليد بالذكاء الاصطناعي">✨ توليد</button>
              <button class="tool-btn" id="wsQuickCompareBtn" title="مقارنة قبل / بعد">◧ مقارنة</button>
              <button class="tool-btn" id="wsQuickFitBtn" title="ملاءمة المعاينة">⤢ ملاءمة</button>
              <input type="file" id="wsQuickUploadInput" accept="image/*" hidden />
            </div>
            <div class="ws-controls">
{studio_controls}
            </div>
          </aside>

          <section class="ws-center" aria-label="منطقة المعاينة">
            <div class="ws-stage-toolbar">
              <div class="zoom-group">
                <button class="tool-btn" id="zoomOutBtn" aria-label="تصغير">−</button>
                <span id="zoomLevelLabel">100%</span>
                <button class="tool-btn" id="zoomInBtn" aria-label="تكبير">+</button>
                <button class="tool-btn" id="zoomFitBtn" title="ملاءمة">⤢</button>
                <button class="tool-btn" id="zoomResetBtn" title="إعادة ضبط">1:1</button>
              </div>
              <div class="toolbar-group">
                <button class="tool-btn" id="compareToggleBtn">◧ قبل / بعد</button>
                <button class="tool-btn" id="panToggleBtn" title="تحريك المعاينة بالسحب">✋ تحريك</button>
              </div>
            </div>

            <div class="ws-viewport" id="wsViewport">
              <div class="ws-transform" id="wsTransform">
{preview_stage}
                <div class="compare-wrap" id="compareWrap" hidden>
                  <div class="compare-before" id="compareBefore"></div>
                  <div class="compare-divider" id="compareDivider">
                    <span class="compare-handle">⇄</span>
                  </div>
                  <span class="compare-label before">قبل</span>
                  <span class="compare-label after">بعد</span>
                </div>
              </div>
            </div>
            <div class="ws-statusline" id="wsStatusLine">اسحب للتحريك • Ctrl+عجلة الفأرة للتكبير • Ctrl+0 للملاءمة</div>
            <div class="mockup-overlay" id="mockupOverlay" hidden>
              <div class="mockup-overlay-head">
                <strong id="mockupOverlayTitle">معاينة Mockup فوتوغرافي</strong>
                <button class="tool-btn" id="mockupOverlayDownload">تحميل PNG</button>
                <button class="tool-btn" id="mockupOverlayClose">✕</button>
              </div>
              <img id="mockupOverlayImg" alt="معاينة Mockup" />
            </div>
            <div class="variants-strip" id="aiVariantsStrip" hidden aria-label="تنويعات التصميم المولّدة"></div>
{rest_of_right}
          </section>

          <aside class="ws-inspector" id="layersPanel" aria-label="محرر الطبقات" hidden>
            <div class="inspector-header">
              <strong>🧩 محرر الطبقات</strong>
              <button class="tool-btn" id="closeLayersBtn" aria-label="إغلاق">✕</button>
            </div>
            <div class="layer-create-row">
              <button class="tool-btn" id="addTextLayerBtn">+ نص</button>
              <button class="tool-btn" id="addRectLayerBtn">+ مستطيل</button>
              <button class="tool-btn" id="addCircleLayerBtn">+ دائرة</button>
              <button class="tool-btn" id="addStarLayerBtn">+ زخرف</button>
              <button class="tool-btn" id="addImageLayerBtn">+ صورة</button>
              <input type="file" id="layerImageInput" accept="image/*" hidden />
            </div>
            <div class="layer-canvas-wrap">
              <canvas id="layerCanvas" width="640" height="440"></canvas>
            </div>
            <div class="layer-opacity-row">
              <label for="layerOpacity">الشفافية <span id="layerOpacityVal">100%</span></label>
              <input type="range" id="layerOpacity" min="0" max="100" value="100" />
            </div>
            <div class="layer-controls-row">
              <button class="tool-btn" id="layerUpBtn">↑ أمام</button>
              <button class="tool-btn" id="layerDownBtn">↓ خلف</button>
              <button class="tool-btn" id="layerDeleteBtn">🗑 حذف</button>
              <button class="tool-btn" id="layerUndoBtn">↶ تراجع</button>
              <button class="tool-btn" id="layerRedoBtn">↷ إعادة</button>
            </div>
            <ul class="layer-list" id="layerList"></ul>
            <div class="layer-export-row">
              <button class="btn btn-sm btn-primary" id="applyLayersBtn">تطبيق على التصميم</button>
              <button class="btn btn-sm btn-blue" id="exportLayersPngBtn">PNG</button>
              <button class="btn btn-sm" id="exportLayersSvgBtn">SVG</button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  </div>

{settings_modal}

  <!-- Auth Modal -->
  <div class="modal-backdrop" id="authModal">
    <div class="modal modal-sm">
      <div class="modal-header">
        <h2>حساب moinfo السحابي</h2>
        <button class="btn btn-sm" id="closeAuthBtn">✕</button>
      </div>
      <div class="modal-body">
        <div class="auth-tabs">
          <button class="btn btn-sm btn-primary" id="loginTabBtn">تسجيل الدخول</button>
          <button class="btn btn-sm" id="registerTabBtn">إنشاء حساب</button>
        </div>
        <form id="authForm" class="auth-form">
          <div class="control-group" id="authNameGroup" hidden>
            <label>الاسم</label>
            <input type="text" id="authName" autocomplete="name" />
          </div>
          <div class="control-group">
            <label>البريد الإلكتروني</label>
            <input type="email" id="authEmail" required autocomplete="email" />
          </div>
          <div class="control-group">
            <label>كلمة المرور</label>
            <input type="password" id="authPassword" required minlength="6" autocomplete="current-password" />
          </div>
          <button type="submit" class="btn btn-primary" id="authSubmitBtn" style="width:100%;">دخول</button>
        </form>
        <div id="authStatus" class="auth-status"></div>
        <button class="btn btn-sm" id="logoutBtn" hidden style="width:100%;margin-top:8px;">تسجيل الخروج</button>
        <p class="auth-footnote">تُحفظ تصاميمك ومفضلتك ومكتبة مهاراتك في قاعدة البيانات السحابية مع رصيد توليد محدد لكل باقة.</p>
      </div>
    </div>
  </div>

  <!-- Mobile Fixed Bottom Navigation -->
  <nav class="mobile-bottom-nav" id="mobileBottomNav" aria-label="التنقل السريع">
    <button class="mnav-item" data-mnav="templates"><span>▦</span><small>القوالب</small></button>
    <button class="mnav-item" data-mnav="upload"><span>⬆</span><small>رفع</small></button>
    <button class="mnav-item mnav-primary" data-mnav="studio"><span>✦</span><small>الاستوديو</small></button>
    <button class="mnav-item" data-mnav="gang"><span>▤</span><small>الرول</small></button>
    <button class="mnav-item" data-mnav="history"><span>◷</span><small>السجل</small></button>
    <input type="file" id="mobileUploadInput" accept="image/*" hidden />
  </nav>

  <div class="toast" id="toast"></div>

  <script src="js/config.js" defer></script>
  <script src="js/adaptive.js" defer></script>
  <script src="js/data.js" defer></script>
  <script src="js/legacy-app.js" defer></script>
  <script src="js/api.js" defer></script>
  <script src="js/layers.js" defer></script>
  <script src="js/workspace.js" defer></script>
  <script src="js/app.js" defer></script>
</body>
</html>
'''

(base / "index.html").write_text(html, encoding="utf-8", newline="\n")
print("built index.html:", len(html), "chars")
