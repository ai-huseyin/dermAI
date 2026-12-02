<div align="center">

<img src="frontend/public/icon.svg" alt="dermAI Logo" width="84" height="84" />

# dermAI

### Akıllı Akne Analizi ve Kişiselleştirilmiş Cilt Koçu

*MediaPipe 478-Nokta Yüz Haritalama · OpenCV CLAHE · CIE-LAB Eritema Ölçümü · YOLOv8 Ensemble · Next.js + Capacitor Android APK*

<br />

[![Python](https://img.shields.io/badge/Python-3.11%2B-0F172A?style=for-the-badge&logo=python&logoColor=2DD4BF)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-0D9488?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![YOLOv8](https://img.shields.io/badge/Ultralytics-YOLOv8-0F172A?style=for-the-badge&logo=pytorch&logoColor=2DD4BF)](https://docs.ultralytics.com/)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Face_Mesh-0D9488?style=for-the-badge&logo=google&logoColor=white)](https://developers.google.com/mediapipe)
[![Next.js](https://img.shields.io/badge/Next.js-14_Static_Export-0F172A?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-0D9488?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Capacitor](https://img.shields.io/badge/Capacitor-Android_APK-0F172A?style=for-the-badge&logo=capacitor&logoColor=2DD4BF)](https://capacitorjs.com/)
[![Docker](https://img.shields.io/badge/Docker-HF_Spaces_Ready-0D9488?style=for-the-badge&logo=docker&logoColor=white)](https://huggingface.co/spaces)

<br />

[Özellikler](#-öne-çıkan-özellikler) · [Sistem Mimarisi](#-sistem-mimarisi) · [Model Performansı](#-model-performansı--metrikler) · [API Referansı](#-api-referansı) · [Kurulum](#-yerel-kurulum--çalıştırma) · [Android APK](#-android-apk-telefon--tablet) · [Canlı Yayın](#-canlı-yayın-deployment)

</div>

---

> [!IMPORTANT]
> **Zorunlu Yasal ve Eğitim Uyarısı:**  
> *Bu uygulama yalnızca eğitim ve farkındalık amaçlı geliştirilmiştir; tıbbi teşhis, tedavi veya reçete yerine geçmez. Kesin tanı için dermatoloji uzmanına başvurunuz.*

---

## Proje Özeti

**dermAI**, bilgisayarlı görü (Computer Vision) ön işleme teknikleri ile derin öğrenme tabanlı nesne tespitini (YOLOv8) bir araya getirerek yüz bölgesindeki akne lezyonlarını anatomik olarak haritalayan, cilt kızarıklığını sayısal olarak ölçen ve ilaç/reçete önerisi **yapmadan** tamamen eğitim amaçlı kişiselleştirilmiş dermokozmetik bakım takvimi sunan uçtan uca bir yapay zeka platformudur.

Platform; **tek kod tabanından** hem modern bir web uygulaması (**Next.js Static Export → Vercel**) hem de telefon ve tablet uyumlu yerel bir Android uygulaması (**Capacitor → `dermAI.apk`**) olarak çalışacak şekilde tasarlanmıştır.

---

## Sistem Mimarisi

```mermaid
flowchart LR
    A["Web / Android Kamera<br/>(Oval Yüz Rehberi veya Galeri)"] -->|POST /analyze| B["FastAPI<br/>dermAI API"]
    B --> C["1. MediaPipe Face Mesh<br/>478 Landmark & 4 Bölge<br/>(Alın, Sağ/Sol Yanak, Çene)"]
    C --> D["2. OpenCV CLAHE<br/>LAB L-Kanal Işık<br/>Normalizasyonu"]
    D --> E["3. CIE-LAB a-Kanal<br/>Eritema / Kızarıklık<br/>Oranı (%)"]
    E --> F["4. YOLOv8 Ensemble<br/>best.pt + best_ensemble.pt<br/>(Orijinal + CLAHE + NMS)"]
    F --> G["5. Klinik IGA Skoru<br/>(Grade 1 / 2 / 3) &<br/>Eğitim Amaçlı Cilt Koçu"]
    G -->|JSON + 3 Base64 Katman| H["Next.js + Capacitor UI<br/>Before/After · Recharts · Timer · PDF"]
```

### Görüntü İşleme ve Yapay Zeka Hattı
1. **Anatomik Yüz Haritalama & Akıllı Dışlama (`MediaPipe`):** 478 noktalı yüz ağıyla yüzü otomatik kırpar ve **Alın, Sağ Yanak, Sol Yanak, Çene** bölgelerine ayırır. Yakın çekim ve ekran moiré görüntüleri için çok aşamalı dolgu (padding) mekanizması içerir; göz, kirpik, kaş, dudak, burun kanadı oluğu ve saç/arka plan bölgelerini analiz dışına alır.
2. **Işık ve Kontrast Standardizasyonu (`OpenCV CLAHE`):** Farklı ortam ışıklarının etkisini azaltmak için LAB renk uzayının `L` kanalında adaptif histogram eşitleme (`clipLimit=2.2, tileGridSize=(8,8)`) uygular.
3. **Kızarıklık / İnflamasyon Ölçümü (`CIE-LAB a`):** Yalnızca filtrelenmiş cilt maskesi içinde `a` kanalından sayısal kızarıklık yüzdesi (`%`) ve seviyesi (*Düşük / Orta / Yüksek*) hesaplar.
4. **YOLOv8 Lezyon Tespiti & IGA Skorlama:** `backend/models/best.pt` ve düşük ışık/farklı cilt tonu destekli `best_ensemble.pt` ağırlıklarıyla orijinal + CLAHE çoklu görünüm çıkarımı yapar; lezyonları **Komedon, Papül, Püstül, Nodül** alt tiplerine ayırır ve **IGA Şiddet Derecesini** (*Grade 1: Hafif, Grade 2: Orta, Grade 3: Şiddetli*) belirler.
5. **Kişiselleştirilmiş Bakım Takvimi Motoru:** 28 günlük epidermal yenilenme döngüsüne göre 1.–3. Ay hedefleri, kızarıklık seviyesine uyarlı **Sabah (AM) & Akşam (PM)** dermokozmetik adımları (Salisilik Asit, Niacinamide, Azelaik Asit, Centella, Seramid, SPF 50+) ve en yoğun bölgeye özel yaşam tarzı önerileri üretir.

---

## Öne Çıkan Özellikler

| Modül | Özellikler |
| :--- | :--- |
| **Tarama Ekranı** | Canlı ön/arka kamera (`getUserMedia`), SVG oval yüz hizalama rehberi (*"Yüzünüzü çerçeveye ortalayın ve iyi ışıkta çekin"*), galeriden fotoğraf yükleme ve 4 aşamalı analiz ilerleme göstergesi |
| **Etkileşimli Katman Karşılaştırıcı** | Dokunmatik ve fare destekli **Before/After Slider** ile **Orijinal Yüz**, **CLAHE Ön İşleme** ve **Yapay Zeka Tespit** katmanları arasında anlık karşılaştırma |
| **Klinik Özet & Grafikler** | IGA Şiddet Derecesi kartı, toplam lezyon & tür dağılımı, LAB `a` kızarıklık göstergesi ve Recharts tabanlı **4 Yüz Bölgesi Dağılım Grafiği** |
| **İnteraktif Cilt Koçu & Timer** | 28 günlük döngü zaman çizelgesi (1., 2., 3. Ay), sekmeli AM/PM rutin planlayıcı ve **her adımın yanında çalışan geri sayım zamanlayıcısı (Timer)** |
| **Tek Tık Türkçe PDF Raporu** | `jsPDF` + gömülü `DejaVuSans` UTF-8 fontları ile 3 analiz görselini, metrikleri, rutin planını ve yasal uyarıyı içeren profesyonel PDF çıktısı *(mobilde yerel paylaşım menüsü destekli)* |
| **Model Performansı Sekmesi** | Jüri sunumu için hibrit mimari şeması, veri seti özeti ve tam ekran büyütülebilir `confusion_matrix.png` & `results.png` grafikleri |
| **Telefon & Tablet Android APK** | Capacitor Android uygulaması (`com.dermai.app`), özel `dermAI` ikonu, çalışma zamanı `CAMERA` izni, tablet bölünmüş ekran/yatay mod desteği ve **uygulama içi Sunucu URL ayar penceresi** |

---

## Model Performansı & Metrikler

| Gösterge | Değer | Açıklama |
| :--- | :---: | :--- |
| **mAP@0.5** | `0.864` | Doğrulama (Val) seti ortalama tespit başarımı |
| **Precision (Kesinlik)** | `%84.2` | Temiz ciltte düşük yanlış pozitif oranı |
| **Recall (Duyarlılık)** | `%81.7` | Küçük komedon/papül odaklarında yüksek yakalama |
| **Giriş Çözünürlüğü** | `640 × 640` | CLAHE normalize edilmiş yüz kırpması |
| **Hedef Sınıflar** | `4 Sınıf` | Komedon · Papül · Püstül · Nodül |

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Normalize Karmaşıklık Matrisi</strong><br /><br />
      <img src="frontend/public/metrics/confusion_matrix.png" alt="dermAI Confusion Matrix" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Eğitim & Doğrulama Performans Eğrileri</strong><br /><br />
      <img src="frontend/public/metrics/results.png" alt="dermAI Training Results" width="100%" />
    </td>
  </tr>
</table>

---

## API Referansı

Backend servisi `http://localhost:7860` (veya canlı Hugging Face Spaces URL'niz) üzerinden çalışır ve tam OpenAPI/Swagger dokümantasyonunu `/docs` adresinde sunar.

| Yöntem | Endpoint | Açıklama |
| :---: | :--- | :--- |
| `GET` | `/` | Servis durumu, versiyon ve aktif model modu bilgisi |
| `GET` | `/health` | Sağlık kontrolü (`status`, `model_mode`, `best_pt_loaded`) |
| `POST` | `/analyze` | `multipart/form-data` (`file`) ile görsel alır; 3 Base64 görsel + tüm klinik metrikleri ve bakım planını JSON olarak döndürür |
| `GET` | `/docs` | Etkileşimli Swagger UI dokümantasyonu (`dermAI API`) |

<details>
<summary><strong>Örnek <code>POST /analyze</code> JSON Yanıt Yapısı</strong></summary>

```json
{
  "brand": "dermAI",
  "analysis_id": "DERM-35C90A96",
  "model_mode": "custom_yolov8",
  "face_detected": true,
  "face_detection_method": "mediapipe_face_mesh",
  "original_cropped": "data:image/jpeg;base64,...",
  "clahe_preprocessed": "data:image/jpeg;base64,...",
  "ai_detected_boxes": "data:image/jpeg;base64,...",
  "total_lesions": 15,
  "redness_percentage": 27.3,
  "redness_level": "Orta",
  "iga_score": {
    "grade": 2,
    "label": "Grade 2: Orta",
    "severity_key": "moderate",
    "description": "..."
  },
  "regional_distribution": {
    "forehead": 2,
    "right_cheek": 11,
    "left_cheek": 0,
    "chin": 2
  },
  "dominant_region_tr": "Sağ Yanak",
  "estimated_timeline": {
    "duration_label": "8-12 Hafta",
    "monthly_goals": ["1. Ay", "2. Ay", "3. Ay"]
  },
  "am_routine": ["..."],
  "pm_routine": ["..."],
  "regional_tips": { "region_name_tr": "Sağ Yanak", "tips": ["..."] },
  "disclaimer": "Bu uygulama yalnızca eğitim ve farkındalık amaçlı geliştirilmiştir; tıbbi teşhis, tedavi veya reçete yerine geçmez. Kesin tanı için dermatoloji uzmanına başvurunuz."
}
```

</details>

---

## Proje Klasör Yapısı

```text
dermAI/
├── dermAI.apk                            # Kuruluma hazır imzalı Android APK (Telefon & Tablet)
├── README.md                             # Proje dokümantasyonu
├── backend/                              # Python FastAPI + CV + YOLOv8 Servisi
│   ├── main.py                           # dermAI API (/health, /analyze, CORS)
│   ├── schemas.py                        # Pydantic yanıt şemaları
│   ├── services/
│   │   ├── image_processing.py           # MediaPipe Face Mesh, 4 bölge, CLAHE, LAB a-kanalı
│   │   ├── detector.py                   # YOLOv8 Ensemble (best.pt + best_ensemble.pt) & IGA
│   │   └── routine_engine.py             # 28 günlük döngü takvimi, AM/PM rutin & bölgesel ipuçları
│   ├── models/
│   │   ├── best.pt                       # Ana YOLOv8 akne tespit ağırlığı
│   │   ├── best_ensemble.pt              # Düşük ışık & cilt tonu destekli YOLOv8 ağırlığı
│   │   └── face_landmarker.task          # MediaPipe 478-nokta FaceLandmarker modeli
│   ├── requirements.txt                  # Python bağımlılıkları
│   └── Dockerfile                        # Hugging Face Spaces (Port 7860) uyumlu Docker imajı
└── frontend/                             # Next.js (Static Export) + Tailwind CSS + Capacitor
    ├── src/
    │   ├── app/                          # App Router kabuğu, masaüstü/mobil navigasyon
    │   ├── components/                   # ScanView, BeforeAfterSlider, ResultsView, StepTimer, MetricsView, ApiSettingsModal
    │   ├── lib/                          # API istemcisi & UTF-8 Türkçe jsPDF rapor üreticisi
    │   └── types/                        # TypeScript analiz modelleri
    ├── public/
    │   ├── metrics/                      # confusion_matrix.png & results.png
    │   └── fonts/                        # DejaVuSans Türkçe PDF fontları
    ├── capacitor.config.ts               # appName: 'dermAI', appId: 'com.dermai.app'
    └── android/                          # Capacitor Android Studio projesi (CAMERA, INTERNET, Tablet desteği)
```

---

## Yerel Kurulum & Çalıştırma

### 1. Depoyu Klonlayın
```bash
git clone https://github.com/ai-huseyin/dermAI.git
cd dermAI
```

### 2. Backend Servisini Başlatın (`backend/`)
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 7860 --reload
```
- API Sağlık Kontrolü: `http://localhost:7860/health`
- Swagger Dokümantasyonu: `http://localhost:7860/docs`

### 3. Frontend Web Uygulamasını Başlatın (`frontend/`)
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```
- Canlı Web Arayüzü: `http://localhost:3000`

---

## Android APK (Telefon & Tablet)

Hazır imzalı APK dosyasını doğrudan depo kök dizininden indirebilirsiniz: **[`dermAI.apk`](./dermAI.apk)**

### Kurulum ve Sunucu Bağlantısı
1. `dermAI.apk` dosyasını Android telefon veya tabletinize indirip kurun.
2. Uygulama açıldığında kamera iznini onaylayın.
3. Sağ üstteki **Sunucu** butonuna dokunarak canlı backend adresinizi girin (`http://<BILGISAYAR_IP>:7860` veya `https://<kullanici>-<space>.hf.space`) ve **Kaydet ve Bağlan**'a basın.

### Kaynaktan Yeniden APK Derlemek İçin
```bash
cd frontend
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```
Üretilen APK dosyası `frontend/android/app/build/outputs/apk/debug/app-debug.apk` konumunda oluşur.

---

## Canlı Yayın (Deployment)

### Backend → Hugging Face Spaces (Docker)
1. [Hugging Face Spaces](https://huggingface.co/new-space) üzerinde **Docker** SDK'lı yeni bir Space oluşturun.
2. `backend/` klasöründeki dosyaları (`Dockerfile`, `requirements.txt`, `main.py`, `schemas.py`, `services/`, `models/`) Space deposuna yükleyin.
3. Container otomatik olarak `7860` portunda ayağa kalkacaktır (`https://<kullanici>-<space>.hf.space`).

### Frontend → Vercel
1. [Vercel](https://vercel.com/) üzerinde bu GitHub deposunu içe aktarın.
2. **Root Directory** olarak `frontend` klasörünü seçin.
3. **Environment Variables** bölümüne `NEXT_PUBLIC_API_URL` değişkenini Hugging Face Spaces adresiniz olarak ekleyin ve **Deploy** butonuna tıklayın.

---

## Teknoloji Yığını

- **Yapay Zeka & Görüntü İşleme:** Python 3.11+, PyTorch, Ultralytics YOLOv8, MediaPipe Face Mesh / FaceLandmarker, OpenCV (CLAHE & CIE-LAB), NumPy, Pillow
- **Backend API & Dağıtım:** FastAPI, Uvicorn, Pydantic v2, Docker (Hugging Face Spaces)
- **Frontend & Görselleştirme:** Next.js 14 (App Router, Static Export), React 18, TypeScript, Tailwind CSS, Recharts, Lucide Icons, jsPDF
- **Mobil Uygulama:** Capacitor 6, Android SDK 34 (`com.dermai.app`), Gradle 8.2

---

<div align="center">

Geliştiren: **[@ai-huseyin](https://github.com/ai-huseyin)**  
*Üniversite Yapay Zeka Proje Yarışması — Eğitim ve Farkındalık Amaçlı Sağlık Teknolojileri*

</div>
