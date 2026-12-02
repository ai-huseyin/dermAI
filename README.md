# dermAI — Akıllı Akne Analizi ve Kişiselleştirilmiş Cilt Koçu

> **Zorunlu Eğitim ve Bilgilendirme Uyarısı:** Bu uygulama yalnızca eğitim ve farkındalık amaçlı geliştirilmiştir; tıbbi teşhis, tedavi veya reçete yerine geçmez. Kesin tanı için dermatoloji uzmanına başvurunuz.

**dermAI**, yapay zeka tabanlı görüntü ön işleme (MediaPipe Face Mesh, OpenCV CLAHE, CIE-LAB `a`-kanalı kızarıklık ölçümü) ve YOLOv8 lezyon tespitini modern medikal tasarımlı bir web + Android mobil (Capacitor) arayüzüyle birleştiren uçtan uca bir projedir.

---

## Proje Klasör Yapısı

```text
dermAI/
├── backend/                     # Python FastAPI + CV + YOLOv8 Servisi
│   ├── main.py                  # dermAI API (/health, /analyze, Swagger /docs)
│   ├── schemas.py               # Pydantic API şemaları
│   ├── services/
│   │   ├── image_processing.py  # MediaPipe Face Mesh, 4 bölge haritalama, CLAHE, LAB a-kanalı
│   │   ├── detector.py          # YOLOv8 (models/best.pt + güvenli yedek tespit motoru) & IGA Skoru
│   │   └── routine_engine.py    # 28 günlük döngü takvimi, AM/PM dermokozmetik rutin & bölgesel ipuçları
│   ├── models/                  # Eğitilmiş YOLOv8 ağırlığını buraya (best.pt) yerleştirin
│   ├── requirements.txt
│   └── Dockerfile               # Hugging Face Spaces (Port 7860) uyumlu Docker imajı
└── frontend/                    # Next.js (Static Export) + Tailwind CSS + Capacitor Android
    ├── src/
    │   ├── app/                 # App Router sayfaları ve mobil-öncelikli navigasyon
    │   ├── components/          # ScanView (Canlı Kamera + Oval Rehber), BeforeAfterSlider, ResultsView, StepTimer, MetricsView
    │   ├── lib/                 # API istemcisi (NEXT_PUBLIC_API_URL) & jsPDF Türkçe rapor üreticisi
    │   └── types/               # TypeScript analiz modelleri
    ├── public/metrics/          # Jüri sunumu için confusion_matrix.png & results.png
    ├── capacitor.config.ts      # appName: 'dermAI', appId: 'com.dermai.app'
    └── android/                 # Capacitor Android projesi (CAMERA & INTERNET izinli)
```

---

## 1. Backend Kurulumu ve Çalıştırma (`backend/`)

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 7860 --reload
```

- Swagger API Dokümantasyonu: `http://localhost:7860/docs`
- Eğittiğiniz YOLOv8 ağırlığını `backend/models/best.pt` konumuna koyduğunuzda sistem otomatik olarak `custom_yolov8` modunda çalışır. `best.pt` henüz yoksa sunucu çökmez ve test/demo yedek tespit motoruyla yanıt verir.

### Hugging Face Spaces (Docker) Yayını
1. Hugging Face üzerinde **Docker** SDK'lı yeni bir Space oluşturun.
2. `backend/` klasör içeriğini (`Dockerfile`, `requirements.txt`, `main.py`, `schemas.py`, `services/`, `models/best.pt`) Space deposuna yükleyin.
3. Space URL'sini (`https://<kullanici>-<space>.hf.space`) frontend ortam değişkeni `NEXT_PUBLIC_API_URL` olarak ayarlayın.

---

## 2. Frontend Kurulumu ve Çalıştırma (`frontend/`)

```bash
cd frontend
npm install
npm run dev
```

Ortam değişkenini `.env.local` dosyasında yapılandırın:
```env
NEXT_PUBLIC_API_URL=http://localhost:7860
```

### Vercel Yayını
- Vercel'de Root Directory olarak `frontend` klasörünü seçin ve `NEXT_PUBLIC_API_URL` ortam değişkenini canlı backend adresinize ayarlayın (`output: 'export'` aktiftir).

---

## 3. Android APK Çıktısı (Capacitor)

```bash
cd frontend
npm run build
npx cap sync android
npx cap open android
```

Android Studio açıldığında **Build → Build Bundle(s) / APK(s) → Build APK(s)** adımıyla `dermAI` Android APK dosyasını oluşturabilirsiniz. `AndroidManifest.xml` içinde `CAMERA` ve `INTERNET` izinleri önceden tanımlanmıştır.

