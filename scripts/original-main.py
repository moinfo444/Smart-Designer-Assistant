from __future__ import annotations

import io
import os
from typing import Literal, Optional

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps
from pydantic import BaseModel

app = FastAPI(
    title="moinfo AI Studio API",
    description="واجهة برمجة Python (FastAPI) لتشغيل استوديو moinfo مع 93 قالباً (DTF / UV DTF / Sublimation) ووضعَي التوليد عبر الإنترنت وAPI المتقدم.",
    version="2.0.0",
    contact={"name": "محمد عيد الحميد حسن", "email": "moinfo444@gmail.com"},
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))

TEMPLATES = [
  {
    "id": "dtf-01",
    "title": "تطريز غرز كثيفة",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "embroidery",
    "desc": "محاكاة تطريز بارز بخيوط لامعة وحدود نظيفة تناسب أفلام DTF.",
    "tag": "Satin Stitch",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional DTF print-ready embroidery graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-02",
    "title": "منفوخ PUFF ثلاثي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "puff",
    "desc": "بروز ناعم يشبه الحبر المنفوخ مع إضاءة حواف واضحة.",
    "tag": "3D Puff",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready puff graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-03",
    "title": "رقعة جينز معتّقة",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "denim",
    "desc": "نسيج جينز مائل مع حواف متآكلة وخياطة صفراء كلاسيكية.",
    "tag": "Vintage Denim",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional DTF print-ready denim graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-04",
    "title": "رقعة مخمل فلوك",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "velvet",
    "desc": "ملمس مخملي عميق بلمعة ألياف فاخرة للملابس الشتوية.",
    "tag": "Flock Velvet",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready velvet graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-05",
    "title": "كروشيه وصوف",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "crochet",
    "desc": "تأثير غرز الكروشيه المتشابكة بطابع يدوي دافئ.",
    "tag": "Yarn Art",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional DTF print-ready crochet graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-06",
    "title": "مخطوطة DTF مفردة",
    "type": "text",
    "typeLabel": "قالب نصي",
    "method": "DTF",
    "effect": "calligraphy",
    "desc": "مخطوطة عربية حادة الحواف مهيّأة للقص والنقل الحراري.",
    "tag": "Arabic DTF",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional DTF print-ready calligraphy graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-07",
    "title": "تشكيلة مخطوطات DTF",
    "type": "text",
    "typeLabel": "قالب نصي",
    "method": "DTF",
    "effect": "calligraphy-multi",
    "desc": "تركيب نصي متعدد الطبقات للتيشيرتات والهوديز.",
    "tag": "Multi Type",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional DTF print-ready calligraphy-multi graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-08",
    "title": "استخراج تصميم وتفريغ",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "extract",
    "desc": "عزل العنصر وتفريغ الخلفية البيضاء لتصدير PNG شفاف.",
    "tag": "BG Knockout",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready extract graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-09",
    "title": "هالفتون داكن للقمصان",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "halftone",
    "desc": "تحويل التدرجات إلى نقاط هالفتون تقلل سماكة الحبر على القماش.",
    "tag": "DTF Halftone",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional DTF print-ready halftone graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-10",
    "title": "تشققات فينتج 90s",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "distressed",
    "desc": "ملمس تآكل وتشقق كلاسيكي يمنح التيشيرت روح التسعينات.",
    "tag": "Distressed",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready distressed graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-11",
    "title": "لامع جليتر حراري",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "glitter",
    "desc": "توزيع حبيبات لمعان برّاقة بتباين لوني جذاب.",
    "tag": "Glitter FX",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional DTF print-ready glitter graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-12",
    "title": "شعار معدني مذهّب",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "foil",
    "desc": "لمعة ذهبية وبرتقالية تحاكي رقائق الفويل الحراري.",
    "tag": "Metallic Foil",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional DTF print-ready foil graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-13",
    "title": "رقعة شينيل جامعية",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "chenille",
    "desc": "مظهر شارات الجامعات الأمريكية الوبرية بإطار مزدوج.",
    "tag": "Chenille Badge",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional DTF print-ready chenille graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-14",
    "title": "نيون ستريت وير",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "neon",
    "desc": "توهج أزرق وبرتقالي قوي مثالي للملابس السوداء.",
    "tag": "Street Neon",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready neon graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-15",
    "title": "ستنسل كروم عالي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "chrome",
    "desc": "انعكاس معدني متدرج بدرجات الأزرق والأصفر الساطع.",
    "tag": "Liquid Chrome",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional DTF print-ready chrome graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-16",
    "title": "تأثير بخاخ جرافيتي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "spray",
    "desc": "حواف رذاذ ديناميكية بطابع الفن الحضري الجريء.",
    "tag": "Spray Urban",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready spray graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-17",
    "title": "طبقات ظل رياضي",
    "type": "text",
    "typeLabel": "قالب نصي",
    "method": "DTF",
    "effect": "outline-stack",
    "desc": "نص رياضي بحدود متتالية وظلال واضحة للأطقم.",
    "tag": "Varsity Stack",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional DTF print-ready outline-stack graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-18",
    "title": "ختم نادي دائري",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "badge-round",
    "desc": "شعار دائري متوازن للصدريات والأكمام والقبعات.",
    "tag": "Chest Badge",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional DTF print-ready badge-round graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-19",
    "title": "كوميك حبر أزرق وبرتقالي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "pop",
    "desc": "حدود سوداء سميكة وتباين حاد مناسب للمشاهد الجريئة.",
    "tag": "Pop Comic",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional DTF print-ready pop graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-20",
    "title": "خطوط سرعة ديناميكية",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "speed-lines",
    "desc": "تأثير حركة جانبية حادة لتصاميم الرياضة والسباقات.",
    "tag": "Motion FX",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready speed-lines graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-21",
    "title": "فصل قناة الأبيض",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "spot-white",
    "desc": "تحضير بصري واضح لتحديد مناطق الحبر الأبيض السفلي.",
    "tag": "White Base",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional DTF print-ready spot-white graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-22",
    "title": "تباين قماش داكن",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "bw",
    "desc": "تبسيط عالي التباين يبرز التفاصيل على الأقمشة الغامقة.",
    "tag": "High Contrast",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready bw graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-01",
    "title": "كريستال لامع 3D",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "puff",
    "desc": "بروز ورنيش شفاف يظهر كملصق زجاجي فاخر على الأسطح الصلبة.",
    "tag": "Crystal Gloss",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional UV DTF print-ready puff graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-02",
    "title": "شعار ذهبي بارز UV",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "foil",
    "desc": "تأثير تذهيب أصفر وبرتقالي مع حواف محددة بالورنيش.",
    "tag": "Gold Varnish",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional UV DTF print-ready foil graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-03",
    "title": "هولوجرافيك متعدد الطيف",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "holo",
    "desc": "انعكاسات قوسية مائلة للأزرق والأصفر لملصقات الأجهزة.",
    "tag": "Holo UV",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional UV DTF print-ready holo graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-04",
    "title": "كروم مرآتي حاد",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "chrome",
    "desc": "سطح معدني عاكس يناسب الكؤوس الحرارية وعبوات العطور.",
    "tag": "Mirror Chrome",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional UV DTF print-ready chrome graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-05",
    "title": "مطفي + ورنيش موضعي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "spot-gloss",
    "desc": "تباين بين الخلفية المطفية والعناصر اللامعة البارزة.",
    "tag": "Spot UV",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional UV DTF print-ready spot-gloss graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-06",
    "title": "ملصق أكريليك شفاف",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "extract",
    "desc": "تفريغ نظيف لحواف شفافة دقيقة دون هالة بيضاء.",
    "tag": "Clear Decal",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional UV DTF print-ready extract graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-07",
    "title": "تأثير نقش زجاج مصنفر",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "frost",
    "desc": "ملمس زجاج رملي أبيض وأزرق أنيق للهدايا.",
    "tag": "Frosted Glass",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional UV DTF print-ready frost graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-08",
    "title": "شريط غلاف كوب 360°",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "wrap",
    "desc": "توزيع أفقي متوازن يناسب لف التمبلر والأكواب.",
    "tag": "Tumbler Wrap",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional UV DTF print-ready wrap graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-09",
    "title": "ختم عبوة عطر فاخر",
    "type": "text",
    "typeLabel": "قالب نصي",
    "method": "UV DTF",
    "effect": "calligraphy",
    "desc": "حروف دقيقة بارزة مثالية للزجاج الداكن والشفاف.",
    "tag": "Bottle Label",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional UV DTF print-ready calligraphy graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-10",
    "title": "ملمس معدن مصقول",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "brushed",
    "desc": "خطوط معدنية أفقية ناعمة لملصقات المعدات والإلكترونيات.",
    "tag": "Brushed Metal",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional UV DTF print-ready brushed graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-11",
    "title": "ملصق ضد الماء مقوى",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "badge-round",
    "desc": "إطار متين وزوايا دائرية للاستخدام الخارجي والسيارات.",
    "tag": "Waterproof",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional UV DTF print-ready badge-round graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-12",
    "title": "تأثير حفر خشبي دافئ",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "wood",
    "desc": "تناغم درجات البرتقالي الداكن مع تباين الحفر.",
    "tag": "Wood Look",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional UV DTF print-ready wood graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-13",
    "title": "ملصق أسطول سيارات أسود",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "car-black",
    "desc": "ستنسل سيارات أسود حاد الحواف للزجاج والهياكل.",
    "tag": "Auto Decal",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional UV DTF print-ready car-black graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-14",
    "title": "سيارة واحدة متجهية UV",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "car-black-single",
    "desc": "رمز سيارة مفرد واضح الخطوط للقص والتثبيت بالضغط.",
    "tag": "Single Auto",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional UV DTF print-ready car-black-single graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-15",
    "title": "إطار هدية معدني",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "paper",
    "desc": "طبقات بارزة تعطي عمقاً لافتاً لصناديق الهدايا.",
    "tag": "Gift Seal",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional UV DTF print-ready paper graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-16",
    "title": "صلصال ناعم 3D UV",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "clay",
    "desc": "أشكال منتفخة ناعمة مناسبة لملصقات الهواتف واللابتوب.",
    "tag": "Puffy Decal",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional UV DTF print-ready clay graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-01",
    "title": "تدرج لوني ناري وبارد",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "gradient",
    "desc": "انسياب لوني بين البرتقالي والأصفر والأزرق بلا حدود مرئية.",
    "tag": "Ombre Wrap",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional Sublimation print-ready gradient graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-02",
    "title": "غلاف كوب بانورامي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "wrap",
    "desc": "توزيع عرضي واسع مناسب لأكواب 11oz و15oz البوليستر.",
    "tag": "Mug 11oz",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional Sublimation print-ready wrap graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-03",
    "title": "تدرجات مائية ناعمة",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "watercolor",
    "desc": "انتشار عضوي للدرجات اللونية يظهر بشكل رائع على الأكواب والوسائد.",
    "tag": "Watercolor",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional Sublimation print-ready watercolor graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-04",
    "title": "رخام أزرق وعروق ذهبية",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "marble",
    "desc": "توزيع رخامي فاخر بدرجات الأزرق والأصفر الذهبي.",
    "tag": "Gold Marble",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional Sublimation print-ready marble graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-05",
    "title": "نمط تاي داي حيوي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "tiedye",
    "desc": "تداخل حلزوني مشبع مناسب للتيشيرتات الرياضية البيضاء.",
    "tag": "Tie-Dye",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional Sublimation print-ready tiedye graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-06",
    "title": "غروب ريترو 80s",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "retro-sun",
    "desc": "شمس متدرجة بالبرتقالي والأصفر مع خطوط أفقية زرقاء.",
    "tag": "Retro Sunset",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional Sublimation print-ready retro-sun graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-07",
    "title": "مجرة ونجوم مضيئة",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "galaxy",
    "desc": "سماء ليلية زرقاء متوهجة بنقاط ضوئية صفراء وبرتقالية.",
    "tag": "Galaxy Print",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional Sublimation print-ready galaxy graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-08",
    "title": "باترن لا نهائي Seamless",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "pattern",
    "desc": "تكرار هندسي متناغم مناسب للتغطية الكاملة All-Over.",
    "tag": "All-Over",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional Sublimation print-ready pattern graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-09",
    "title": "تمويه رياضي حديث",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "camo",
    "desc": "أشكال هندسية متداخلة بدرجات الفريق البرتقالي والأزرق.",
    "tag": "Jersey Camo",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional Sublimation print-ready camo graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-10",
    "title": "إطار لوح صخري فوتوغرافي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "notebook",
    "desc": "حدود ناعمة تحافظ على تفاصيل الصورة داخل الحواف.",
    "tag": "Photo Slate",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional Sublimation print-ready notebook graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-11",
    "title": "ماوس باد جرافيكي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "neon",
    "desc": "خطوط طاقة عصرية لسطح المكتب وألعاب الفيديو.",
    "tag": "Desk Mat",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional Sublimation print-ready neon graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-12",
    "title": "توزيع تمبلر 20oz",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "gradient-stripes",
    "desc": "شرائط عمودية متدرجة تقلل بروز خط الالتقاء.",
    "tag": "20oz Wrap",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional Sublimation print-ready gradient-stripes graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-13",
    "title": "فسيفساء وسادة ديكورية",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "mosaic",
    "desc": "مربعات لونية متوازنة بأسلوب عصري للمنزل.",
    "tag": "Home Decor",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional Sublimation print-ready mosaic graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-14",
    "title": "مخطوطة صيفية متدرجة",
    "type": "text",
    "typeLabel": "قالب نصي",
    "method": "Sublimation",
    "effect": "calligraphy",
    "desc": "خط عربي بتدرج حراري مشرق للشنط القماشية.",
    "tag": "Summer Type",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional Sublimation print-ready calligraphy graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-15",
    "title": "ضربات فرشاة جريئة",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "spray",
    "desc": "تأثير دهان حيوي ينسجم مع ألياف البوليستر.",
    "tag": "Brush Art",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional Sublimation print-ready spray graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-16",
    "title": "تدرجات بوب مشبعة",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "pop",
    "desc": "تشبع لوني مرتفع يمنح نتائج زاهية بعد الكبس الحراري.",
    "tag": "Vivid Pop",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional Sublimation print-ready pop graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-23",
    "title": "ستيكر نسيج شبكي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "halftone",
    "desc": "ملمس شبكي ناعم يسمح بتهوية القماش ويقلل ثقل الحبر.",
    "tag": "Mesh Grid",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional DTF print-ready halftone graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-24",
    "title": "ختم ناري عتيق",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "distressed",
    "desc": "تأثير كشط حواف يشبه الأختام الحرارية الكلاسيكية.",
    "tag": "Burn Seal",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready distressed graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-25",
    "title": "شريط تحذير أصفر",
    "type": "text",
    "typeLabel": "قالب نصي",
    "method": "DTF",
    "effect": "outline-stack",
    "desc": "خطوط عرضية قوية باللون الأصفر والأسود لستايل الشارع.",
    "tag": "Hazard Band",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional DTF print-ready outline-stack graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-26",
    "title": "حبر متوهج أزرق",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "neon",
    "desc": "تباين أزرق ساطع مخصّص للملابس الليلية والرياضية.",
    "tag": "Cyber Glow",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready neon graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-27",
    "title": "باتش جلد مطبوع",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "wood",
    "desc": "محاكاة رقعة جلدية بنية وبرتقالية بخياطة محيطية.",
    "tag": "Leather Patch",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional DTF print-ready wood graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-17",
    "title": "ملصق شفاف بحدود بارزة",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "puff",
    "desc": "حافة ورنيش شفافة مرتفعة تعطي فخامة على الزجاج.",
    "tag": "Raised Clear",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional UV DTF print-ready puff graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-18",
    "title": "شعار أكواب قهوة مختصة",
    "type": "text",
    "typeLabel": "قالب نصي",
    "method": "UV DTF",
    "effect": "calligraphy",
    "desc": "خط بارز مقاوم للماء والحرارة للكؤوس المعدنية.",
    "tag": "Cafe Seal",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional UV DTF print-ready calligraphy graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-19",
    "title": "ختم معدني أزرق ليزري",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "chrome",
    "desc": "لمعان معدني مائل للأزرق يناسب اللابتوب والهواتف.",
    "tag": "Laser Blue",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional UV DTF print-ready chrome graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-20",
    "title": "ورنيش موضعي نقاط",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "halftone",
    "desc": "نمط نقاط لامعة متباينة مع سطح مطفي أنيق.",
    "tag": "Dot Varnish",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional UV DTF print-ready halftone graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-21",
    "title": "ملصق أمان ضد العبث",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "mosaic",
    "desc": "نمط هندسي دقيق لحماية العبوات التجارية.",
    "tag": "Safety Seal",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional UV DTF print-ready mosaic graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-17",
    "title": "تموجات محيطية زرقاء",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "gradient",
    "desc": "انسياب هادئ بدرجات الأزرق السماوي والذهبي.",
    "tag": "Ocean Wave",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional Sublimation print-ready gradient graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-18",
    "title": "فسيفساء صحراوية دافئة",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "mosaic",
    "desc": "زخرفة برتقالية وصفراء متكررة للوسائد والشنط.",
    "tag": "Desert Tile",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional Sublimation print-ready mosaic graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-19",
    "title": "قالب درع / مجسم هدية",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "paper",
    "desc": "تأطير متزن للهدايا والدروع الحرارية اللامعة.",
    "tag": "Gift Plaque",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional Sublimation print-ready paper graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-20",
    "title": "خلفية نيون قيمنق",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "neon",
    "desc": "توزيع مثالي لماوس باد الألعاب والأكواب الحرارية.",
    "tag": "Gamer Wrap",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional Sublimation print-ready neon graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-21",
    "title": "مخطوطة رياضية متدرجة",
    "type": "text",
    "typeLabel": "قالب نصي",
    "method": "Sublimation",
    "effect": "outline-stack",
    "desc": "حروف عريضة مائلة بأعلى وضوح لأطقم الفرق.",
    "tag": "Team Type",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional Sublimation print-ready outline-stack graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-28",
    "title": "حبر فلوري مشع (Fluo)",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "neon",
    "desc": "تأثير أحبار فلورية مشعة على القمصان الداكنة مستلهم من CMYK+W+Fluo.",
    "tag": "CMYK+W+Fluo",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready neon graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-29",
    "title": "شعار TPU 3D سميك",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "puff",
    "desc": "طبقة ارتفاع واضحة تحاكي شعارات الأندية والملابس الرياضية.",
    "tag": "3D TPU Thick",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional DTF print-ready puff graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-30",
    "title": "تقليص حافة الأبيض (Choke)",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "spot-white",
    "desc": "تحضير بصري يقلّص الأبيض السفلي 1–2 بكسل لمنع الهالة.",
    "tag": "White Choke",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional DTF print-ready spot-white graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-31",
    "title": "تأثير عاكس للضوء",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "chrome",
    "desc": "مظهر معدني عاكس مثالي للملابس الرياضية والليلية.",
    "tag": "Reflective",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional DTF print-ready chrome graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-32",
    "title": "باتش تطريز 3D حراري",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "embroidery",
    "desc": "دمج نسيج التطريز مع حافة واضحة قابلة للنقل الحراري.",
    "tag": "3D Emb Patch",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready embroidery graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-33",
    "title": "لمسة ناعمة بلا ملمس",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "halftone",
    "desc": "تفريغ نقطي خفيف يقلل وزن الحبر على الأقمشة الصيفية.",
    "tag": "No-Feel DTF",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional DTF print-ready halftone graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-34",
    "title": "دمج جرافيتي فلوري",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "DTF",
    "effect": "spray",
    "desc": "رش حر بدرجات عالية التشبع لخطوط الستريت وير.",
    "tag": "Fluo Spray",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional DTF print-ready spray graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "dtf-35",
    "title": "تسمية مقاسات داخلية",
    "type": "text",
    "typeLabel": "قالب نصي",
    "method": "DTF",
    "effect": "calligraphy",
    "desc": "رقعة ياقة داخلية واضحة المقاس والشعار.",
    "tag": "Neck Tag",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional DTF print-ready calligraphy graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-22",
    "title": "كريستال وجهين (C+W+C)",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "chrome",
    "desc": "هيكل حبر ملون + أبيض عازل + ملون للزجاج والأكريليك الشفاف.",
    "tag": "C+W+C Dual",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional UV DTF print-ready chrome graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-23",
    "title": "صدف لؤلؤي متغيّر (Nacre)",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "holo",
    "desc": "طبقة لمعان لؤلؤية متدرجة تتغير مع زاوية الإضاءة.",
    "tag": "Nacre Pearl",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional UV DTF print-ready holo graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-24",
    "title": "تذهيب UV كامل",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "foil",
    "desc": "تغطية ذهبية موحدة عالية الفخامة للهدايا والعلب.",
    "tag": "Full Foil",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional UV DTF print-ready foil graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-25",
    "title": "تذهيب UV موضعي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "spot-gloss",
    "desc": "دمج المناطق الذهبية اللامعة مع التصميم الملون.",
    "tag": "Spot Foil",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional UV DTF print-ready spot-gloss graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-26",
    "title": "تذهيب بورنيش مزدوج",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "puff",
    "desc": "استبدال الأبيض السفلي بورنيش شفاف للزجاج والمعدن.",
    "tag": "Dual Varnish",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional UV DTF print-ready puff graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-27",
    "title": "ملصق جيلي شفاف (Jelly)",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "frost",
    "desc": "مظهر نصف شفاف محدّب بدون حبر أبيض للأكواب الفاتحة.",
    "tag": "Jelly Label",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional UV DTF print-ready frost graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-28",
    "title": "بروز نافر 3D فائق",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "clay",
    "desc": "تكديس عدة طبقات حبر أبيض لملمس بارز واضح باللمس.",
    "tag": "3D Relief",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional UV DTF print-ready clay graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-29",
    "title": "ليزر هولوجرافيك ذهبي/فضي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "holo",
    "desc": "انعكاس طيفي لافت للزجاجات والعلب الفاخرة.",
    "tag": "Laser Holo",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional UV DTF print-ready holo graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-30",
    "title": "ملمس مطفي مخملي UV",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "velvet",
    "desc": "ورنيش مطفي ناعم يمنع الانعكاسات المزعجة.",
    "tag": "Matte Varnish",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional UV DTF print-ready velvet graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "uv-31",
    "title": "ملصق تطريز UV 3D",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "UV DTF",
    "effect": "embroidery",
    "desc": "تأثير غرز بارزة بالورنيش على الأسطح الصلبة.",
    "tag": "UV Emboss",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional UV DTF print-ready embroidery graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-22",
    "title": "تدرج ICC قياسي",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "gradient",
    "desc": "معاينة متوازنة تراعي تحويل RGB إلى CMYK دون بهتان.",
    "tag": "ICC Ready",
    "colors": [
      "#facc15",
      "#2563eb"
    ],
    "promptEn": "Professional Sublimation print-ready gradient graphic design for '{TEXT}', cohesive palette using #facc15 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-23",
    "title": "فحص بوليستر 100%",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "pop",
    "desc": "تشبع مدروس يعطي أعلى إشراق على خامات البوليستر.",
    "tag": "Poly 100%",
    "colors": [
      "#fb923c",
      "#eab308"
    ],
    "promptEn": "Professional Sublimation print-ready pop graphic design for '{TEXT}', cohesive palette using #fb923c and #eab308, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-24",
    "title": "غلاف قارورة رياضية",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "wrap",
    "desc": "توزيع عرضي منضبط لحواف القوارير المعدنية.",
    "tag": "Bottle Wrap",
    "colors": [
      "#38bdf8",
      "#f97316"
    ],
    "promptEn": "Professional Sublimation print-ready wrap graphic design for '{TEXT}', cohesive palette using #38bdf8 and #f97316, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-25",
    "title": "درع ألمنيوم لامع",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "paper",
    "desc": "تأطير متزن للوحات الألمنيوم الحراري عالية اللمعان.",
    "tag": "Metal Plate",
    "colors": [
      "#f97316",
      "#facc15"
    ],
    "promptEn": "Professional Sublimation print-ready paper graphic design for '{TEXT}', cohesive palette using #f97316 and #facc15, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-26",
    "title": "بطانية فليس متواصلة",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "pattern",
    "desc": "نمط ناعم متكرر مناسب للبطانيات والمنسوجات المنزلية.",
    "tag": "Fleece Wrap",
    "colors": [
      "#0ea5e9",
      "#2563eb"
    ],
    "promptEn": "Professional Sublimation print-ready pattern graphic design for '{TEXT}', cohesive palette using #0ea5e9 and #2563eb, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  },
  {
    "id": "sub-27",
    "title": "تصحيح تباين حراري",
    "type": "image",
    "typeLabel": "قالب صوري",
    "method": "Sublimation",
    "effect": "duotone",
    "desc": "ضبط التباين لتفادي اصفرار أو بهتان الدرجات الغامقة.",
    "tag": "Heat Tune",
    "colors": [
      "#f97316",
      "#0ea5e9"
    ],
    "promptEn": "Professional Sublimation print-ready duotone graphic design for '{TEXT}', cohesive palette using #f97316 and #0ea5e9, crisp isolated composition, production-ready artwork, high contrast edges, 300 DPI"
  }
]


class PromptRequest(BaseModel):
    template_id: str
    text: str = "moinfo"
    print_size: str = "30x40cm"
    dpi: int = 300


def _try_rembg(image_bytes: bytes) -> Optional[bytes]:
    try:
        from rembg import remove  # type: ignore
        return remove(image_bytes)
    except Exception:
        return None


def _knockout_white(img: Image.Image, threshold: int = 225) -> Image.Image:
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.uint8)
    mask = (arr[:, :, 0] >= threshold) & (arr[:, :, 1] >= threshold) & (arr[:, :, 2] >= threshold)
    arr[mask, 3] = 0
    return Image.fromarray(arr, mode="RGBA")


def _apply_bw(img: Image.Image, threshold: int = 135, transparent_bg: bool = False) -> Image.Image:
    arr = np.array(ImageOps.grayscale(img), dtype=np.uint8)
    out = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
    dark = arr < threshold
    out[dark] = [8, 16, 32, 255]
    if not transparent_bg:
        out[~dark] = [255, 255, 255, 255]
    return Image.fromarray(out, mode="RGBA")


@app.get("/api/health")
def health():
    return {"status": "ok", "brand": "moinfo", "templates_count": len(TEMPLATES)}


@app.get("/api/templates")
def list_templates(method: Optional[str] = None):
    if method:
        return {"templates": [t for t in TEMPLATES if t["method"].lower() == method.lower()]}
    return {"templates": TEMPLATES}


@app.post("/api/prompt-builder")
def build_prompt(req: PromptRequest):
    tpl = next((t for t in TEMPLATES if t["id"] == req.template_id), None)
    if not tpl:
        raise HTTPException(status_code=404, detail="القالب غير موجود")
    return {
        "template_id": tpl["id"],
        "method": tpl["method"],
        "prompt": f"{tpl['promptEn'].replace('{TEXT}', req.text)}, size {req.print_size}, {req.dpi} DPI",
    }


@app.post("/api/process-image")
async def process_image(
    file: UploadFile = File(...),
    effect: str = Form("extract"),
    contrast: float = Form(0.55),
    mirror: bool = Form(False),
    spot_white: bool = Form(False),
    transparent_bg: bool = Form(True),
    dpi: int = Form(300),
):
    raw = await file.read()
    img = Image.open(io.BytesIO(raw))

    if effect in ("bw", "car-black", "car-black-single"):
        out = _apply_bw(img, threshold=int(60 + contrast * 150), transparent_bg=transparent_bg)
    elif effect == "extract":
        ai_out = _try_rembg(raw)
        out = Image.open(io.BytesIO(ai_out)).convert("RGBA") if ai_out else _knockout_white(img, int(185 + (1 - contrast) * 55))
    elif effect == "pop":
        out = ImageOps.posterize(ImageEnhance.Color(img.convert("RGB")).enhance(2.0), bits=3).convert("RGBA")
    elif effect == "puff":
        emb = img.convert("RGB").filter(ImageFilter.EMBOSS)
        out = Image.blend(img.convert("RGB"), emb, alpha=0.35).convert("RGBA")
    elif effect == "embroidery":
        out = img.convert("RGBA")
        ov = Image.new("RGBA", out.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        for y in range(0, out.height, 10):
            for x in range(0, out.width, 20):
                d.line([(x, y), (x + 10, y + 6)], fill=(255, 255, 255, 75), width=1)
        out = Image.alpha_composite(out, ov)
    else:
        out = img.convert("RGBA")

    if spot_white:
        arr = np.array(out, dtype=np.uint8)
        arr[arr[:, :, 3] > 25, :3] = [248, 250, 252]
        out = Image.fromarray(arr, mode="RGBA")
    if mirror:
        out = ImageOps.mirror(out)

    buf = io.BytesIO()
    out.save(buf, format="PNG", dpi=(dpi, dpi))
    buf.seek(0)
    return StreamingResponse(buf, media_type="image/png")


if os.path.isdir(FRONTEND_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
else:
    @app.get("/")
    def root():
        return JSONResponse({"service": "moinfo AI Studio API"})
