from typing import Dict, List, Tuple
from schemas import EstimatedTimeline, MonthlyGoal, RegionalTip, RoutineStep

DISCLAIMER_TR = (
    "Bu uygulama yalnızca eğitim ve farkındalık amaçlı geliştirilmiştir; "
    "tıbbi teşhis, tedavi veya reçete yerine geçmez. Kesin tanı için dermatoloji uzmanına başvurunuz."
)

REGION_LABELS_TR: Dict[str, str] = {
    "forehead": "Alın",
    "right_cheek": "Sağ Yanak",
    "left_cheek": "Sol Yanak",
    "chin": "Çene",
}


def build_estimated_timeline(iga_grade: int, redness_pct: float) -> EstimatedTimeline:
    """
    Generates an educational care timeline grounded in the ~28-day epidermal
    cell turnover cycle. Does not provide medical or prescription claims.
    """
    high_redness = redness_pct >= 32.0

    if iga_grade == 1:
        duration_label = "4-6 Hafta"
        cycle_note = (
            "Cildin ortalama 28 günlük epidermal yenilenme döngüsü göz önüne alındığında, "
            "düzenli ve nazik bir dermokozmetik rutinle ilk 1-2 döngüde yüzey dengelenmesi gözlemlenebilir."
        )
        goals = [
            MonthlyGoal(
                month=1,
                month_label="1. Ay (1. Yenilenme Döngüsü)",
                title="Bariyer Desteği & Sebum Dengesi",
                focus="Nazik temizleme, gözenek arındırma ve nem bariyerini koruma",
                expected_outcome="Yüzey parlaklığında azalma, cilt bariyerinin rutine uyumu ve yeni tıkanıklık riskinin düşmesi.",
                progress_percent=45,
            ),
            MonthlyGoal(
                month=2,
                month_label="2. Ay (2. Yenilenme Döngüsü)",
                title="Gözenek Görünümü & Ton Eşitleme",
                focus="Düzenli Niacinamide ve haftalık nazik eksfoliasyon sürekliliği",
                expected_outcome="Daha pürüzsüz cilt dokusu, kızarıklık görünümünde hafifleme ve dengeli sebum üretimi.",
                progress_percent=80,
            ),
            MonthlyGoal(
                month=3,
                month_label="3. Ay (Koruma Fazı)",
                title="İstikrar & Koruyucu Bakım",
                focus="Güneş koruması (SPF 50+) ve kazanılan cilt dengesinin sürdürülmesi",
                expected_outcome="Dengeli, sakin ve çevresel stres faktörlerine karşı dirençli cilt görünümü.",
                progress_percent=100,
            ),
        ]
    elif iga_grade == 2:
        duration_label = "8-12 Hafta"
        cycle_note = (
            "Orta düzey lezyon yoğunluğunda cildin 28 günlük yenilenme döngüsünün en az 2-3 kez "
            "tamamlanması gerekir. Sabırlı, tahriş etmeyen ve güneş korumalı bir bakım takvimi önerilir."
        )
        goals = [
            MonthlyGoal(
                month=1,
                month_label="1. Ay (Adaptasyon Fazı)",
                title="Kızarıklık Yatıştırma & Nazik Arındırma",
                focus="Cilt bariyerini yormadan aktif içeriklere kademeli geçiş"
                + (" (yüksek hassasiyet odaklı)" if high_redness else ""),
                expected_outcome="Kızarıklık hissinin yatışması, cilt yüzeyinde nem dengesinin kurulması.",
                progress_percent=30,
            ),
            MonthlyGoal(
                month=2,
                month_label="2. Ay (Dengelenme Fazı)",
                title="Gözenek Temizliği & Leke Önleme",
                focus="Salisilik/Azelaik asit dengesi ile düzenli akşam bakımı ve gündüz SPF disiplini",
                expected_outcome="Aktif lezyon görünümünde kademeli azalma ve ton eşitsizliğinin hafiflemesi.",
                progress_percent=68,
            ),
            MonthlyGoal(
                month=3,
                month_label="3. Ay (Pekiştirme Fazı)",
                title="Doku İyileşmesi & Uzun Vadeli Rutin",
                focus="Bariyer güçlendirme ve nüks önleyici sürdürülebilir bakım alışkanlığı",
                expected_outcome="Daha sakin, homojen ve düzenli bakım rutinine tam uyumlu cilt profili.",
                progress_percent=100,
            ),
        ]
    else:
        duration_label = "12-16+ Hafta"
        cycle_note = (
            "Yoğun lezyon veya belirgin kızarıklık profilinde cildin 3-4 yenilenme döngüsü boyunca "
            "desteklenmesi önemlidir. Bu düzeyde kişisel değerlendirme için bir dermatoloji uzmanına danışmanız özellikle önerilir."
        )
        goals = [
            MonthlyGoal(
                month=1,
                month_label="1. Ay (Sakinleştirme Fazı)",
                title="Yoğun Bariyer Onarımı & Uzman Değerlendirmesi",
                focus="Agresif peelinglerden kaçınma, Centella/Panthenol ile yatıştırma ve dermatolog görüşü alma",
                expected_outcome="Hassasiyet ve gerginlik hissinin azalması, cildin korunaklı bir zemine oturması.",
                progress_percent=25,
            ),
            MonthlyGoal(
                month=2,
                month_label="2. Ay (Kontrollü Destek Fazı)",
                title="Kızarıklık Yönetimi & Sebum Kontrolü",
                focus="Azelaik Asit ve Niacinamide odaklı nazik destekleyici dermokozmetik rutin",
                expected_outcome="Yüzey inflamasyon görünümünde kademeli sakinleşme ve daha dengeli nem profili.",
                progress_percent=60,
            ),
            MonthlyGoal(
                month=3,
                month_label="3. Ay+ (Sürdürülebilir Bakım)",
                title="Leke Koruması & Uzun Dönem Takip",
                focus="Yüksek SPF koruma, el temasını önleme ve uzman önerileriyle rutin güncellemesi",
                expected_outcome="Post-inflamatuar renk eşitsizliği riskinin azaltılması ve dengeli cilt görünümü.",
                progress_percent=95,
            ),
        ]

    return EstimatedTimeline(
        duration_label=duration_label,
        cycle_note=cycle_note,
        monthly_goals=goals,
    )


def build_routines(iga_grade: int, redness_pct: float) -> Tuple[List[RoutineStep], List[RoutineStep]]:
    """
    Produces educational dermocosmetic AM and PM routines without any prescription
    drug recommendations. Adapts active concentrations and soothing steps based on
    IGA severity and LAB redness percentage.
    """
    sensitive_redness = redness_pct >= 30.0

    # --- MORNING (AM) ROUTINE ---
    am_cleanser_active = (
        "Panthenol (%2) & Gliserinli Nazik Jel"
        if (sensitive_redness or iga_grade == 3)
        else "Çinko PCA & Nazik Amino Asit Temizleyici"
    )
    am_serum_active = (
        "Centella Asiatica (Madecassoside) & Niacinamide (%4)"
        if sensitive_redness
        else "Niacinamide (%5) + Çinko (%1)"
    )
    am_moisturizer_active = (
        "Seramid + Panthenol (B5) + Hyaluronik Asit"
        if (sensitive_redness or iga_grade >= 2)
        else "Hafif Yağsız Hyaluronik Asit Jel Nemlendirici"
    )

    am_routine = [
        RoutineStep(
            step_number=1,
            title="Nazik Sabah Temizliği",
            active_ingredient=am_cleanser_active,
            ingredient_benefit="Cilt bariyerini kurutmadan gece biriken fazla sebumu ve yüzey kalıntılarını arındırır.",
            duration_seconds=60,
            duration_label="60 sn nazik masaj",
            instructions="Ilık su ile yüzünüzü ıslatın, fındık büyüklüğünde temizleyiciyi dairesel hareketlerle 60 saniye uygulayıp durulayın.",
        ),
        RoutineStep(
            step_number=2,
            title="Dengeleyici & Yatıştırıcı Serum",
            active_ingredient=am_serum_active,
            ingredient_benefit="Gözenek görünümünü ve sebum dengesini destekler; kızarıklık görünümünün sakinleşmesine yardımcı olur.",
            duration_seconds=120,
            duration_label="120 sn emilim süresi",
            instructions="Hafif nemli cilde 3-4 damla uygulayın. Ürünün cilde tam olarak yerleşmesi için 2 dakika bekleyin.",
        ),
        RoutineStep(
            step_number=3,
            title="Bariyer Destekleyici Nemlendirme",
            active_ingredient=am_moisturizer_active,
            ingredient_benefit="Gözenekleri tıkamadan (non-komedojenik) nem kaybını önler ve aktif içeriklere karşı cilt toleransını artırır.",
            duration_seconds=90,
            duration_label="90 sn emilim süresi",
            instructions="Yüz ve boyun bölgesine ince bir tabaka halinde yayın; güneş kremi öncesi 90 saniye bekleyin.",
        ),
        RoutineStep(
            step_number=4,
            title="Geniş Spektrumlu Güneş Koruması",
            active_ingredient="SPF 50+ PA++++ Non-Komedojenik UV Filtreleri",
            ingredient_benefit="UV kaynaklı inflamasyon artışını ve akne sonrası koyu leke (PIH) görünümünü önlemeye yardımcı olur.",
            duration_seconds=60,
            duration_label="60 sn homojen uygulama",
            instructions="İki parmak kuralı ile tüm yüze eşit şekilde sürün. Dış mekanda 2-3 saatte bir yenileyin.",
        ),
    ]

    # --- EVENING (PM) ROUTINE ---
    if iga_grade == 1 and not sensitive_redness:
        pm_active_step = RoutineStep(
            step_number=2,
            title="Gözenek Arındırıcı Tonik / Serum",
            active_ingredient="Salisilik Asit (BHA %1-%2)",
            ingredient_benefit="Yağda çözünen yapısı sayesinde gözenek içindeki fazla sebum ve ölü hücre birikimini nazikçe arındırmaya destek olur.",
            duration_seconds=180,
            duration_label="180 sn bekleme süresi",
            instructions="Haftada 3-4 akşam kuru cilde ince bir tabaka uygulayın. Nemlendirici öncesi 3 dakika emilmesini bekleyin.",
        )
    elif iga_grade == 2 and not sensitive_redness:
        pm_active_step = RoutineStep(
            step_number=2,
            title="Hedefli Dengeleyici Bakım",
            active_ingredient="Azelaik Asit (%10) veya Dönüşümlü BHA (%2)",
            ingredient_benefit="Azelaik asit hem cilt tonu eşitsizliğini hem kızarıklık görünümünü yatıştırmaya yardımcı olur; BHA gözenek temizliğini destekler.",
            duration_seconds=180,
            duration_label="180 sn emilim bekleme",
            instructions="Aynı akşamda iki asidi üst üste kullanmayın; gün aşırı dönüşümlü olarak temiz ve kuru cilde uygulayıp 3 dakika bekleyin.",
        )
    else:
        # Grade 3 or high redness -> barrier-first educational guidance
        pm_active_step = RoutineStep(
            step_number=2,
            title="Yatıştırıcı & Kızarıklık Karşıtı Serum",
            active_ingredient="Azelaik Asit (%5-%10) + Centella Asiatica (Cica)",
            ingredient_benefit="Hassas ve kızarık ciltlerde tahriş riskini düşük tutarak cilt tonunu dengelemeye ve bariyeri sakinleştirmeye destek olur.",
            duration_seconds=180,
            duration_label="180 sn emilim bekleme",
            instructions="Tahriş edici fiziksel peelinglerden uzak durun. İnce bir katman uygulayın ve 3 dakika bekledikten sonra bariyer kremine geçin.",
        )

    pm_routine = [
        RoutineStep(
            step_number=1,
            title="Gün Sonu Derin & Nazik Temizlik",
            active_ingredient="pH 5.5 Sülfatsız Nazik Jel Temizleyici",
            ingredient_benefit="Gün boyu biriken güneş kremi, ter ve çevresel partikülleri cilt lipit bariyerine zarar vermeden uzaklaştırır.",
            duration_seconds=60,
            duration_label="60 sn nazik masaj",
            instructions="Özellikle alın, burun kenarları ve çene hattına baskı uygulamadan 60 saniye masaj yaparak durulayın; tek kullanımlık kağıt havluyla tamponlayın.",
        ),
        pm_active_step,
        RoutineStep(
            step_number=3,
            title="Gece Bariyer Onarım Kremi",
            active_ingredient="Centella Asiatica + Seramid NP + Niacinamide (%2)",
            ingredient_benefit="Gece boyunca cildin doğal yenilenme sürecini destekler, transepidermal su kaybını azaltır.",
            duration_seconds=90,
            duration_label="90 sn emilim süresi",
            instructions="Bezelye büyüklüğünde ürünü nazik tampon hareketlerle tüm yüze uygulayın.",
        ),
    ]

    return am_routine, pm_routine


def build_regional_tips(dominant_region: str, regional_counts: Dict[str, int]) -> RegionalTip:
    """
    Returns educational lifestyle and hygiene tips tailored to the facial region
    with the highest detected lesion concentration.
    """
    count = regional_counts.get(dominant_region, 0)
    region_name_tr = REGION_LABELS_TR.get(dominant_region, "Yüz Geneli")

    tips_map: Dict[str, Tuple[str, List[str]]] = {
        "forehead": (
            "Alın bölgesindeki yoğunlaşmalar sıklıkla saç bakım ürünleri, terleme, şapka/bere sürtünmesi ve stres kaynaklı sebum artışı ile ilişkilendirilebilir.",
            [
                "Saç kremi, jöle ve kuru şampuan gibi ürünlerin alın çizgisine temas etmemesine özen gösterin; duşta yüzünüzü saçınızı duruladıktan sonra yıkayın.",
                "Spor ve yoğun terleme sonrasında teri bekletmeden nazikçe arındırın; şapka, bere veya saç bandı gibi aksesuarları düzenli temizleyin.",
                "Alın bölgesine gün içinde elinizle dokunma alışkanlığını azaltın ve uyku düzeninizi koruyun.",
            ],
        ),
        "right_cheek": (
            "Sağ yanak bölgesindeki yoğunlaşmalarda telefon ekranı teması, yastık kılıfı hijyeni ve yüzü ele dayama alışkanlıkları öne çıkabilir.",
            [
                "Yastık kılıfınızı haftada en az 2 kez değiştirin; nefes alan pamuklu veya ipek kılıflar tercih edin.",
                "Cep telefonu ekranınızı her gün antibakteriyel mendille silin veya uzun görüşmelerde kulaklık kullanın.",
                "Masa başında çalışırken sağ yanağınızı avucunuza dayamaktan kaçının ve makyaj fırçalarınızı haftalık temizleyin.",
            ],
        ),
        "left_cheek": (
            "Sol yanak bölgesindeki yoğunlaşmalarda uyuma pozisyonu, telefon teması ve dış ortamdaki sürtünme faktörleri etkili olabilir.",
            [
                "Sol tarafınıza dönük uyuyorsanız yastık kılıfınızı sık sık değiştirin ve saçınızın uyurken yüzünüze temasını azaltın.",
                "Telefon görüşmelerinde ekranın cildinize doğrudan temasını azaltmak için hoparlör veya kulaklık tercih edin.",
                "Yüzünüzü kurularken ortak havlu yerine temiz kişisel havlu veya kağıt havlu ile nazik tamponlama yapın.",
            ],
        ),
        "chin": (
            "Çene ve alt yüz hattındaki yoğunlaşmalar genellikle çeneyi ele yaslama, yüksek glisemik indeksli beslenme, stres ve hormonal dalgalanmalarla ilişkili olabilir.",
            [
                "Gün içinde düşünürken veya bilgisayar başındayken çenenize dokunma/yaslama alışkanlığını fark edip azaltmaya çalışın.",
                "Rafine şeker ve yüksek glisemik indeksli gıdaları dengeli tüketmeye, yeterli su içmeye ve düzenli uykuya özen gösterin.",
                "Çene hattında tekrarlayan derin ve hassas lezyonlar varsa kişisel hormonal/dermatolojik değerlendirme için bir dermatoloji uzmanına danışın.",
            ],
        ),
    }

    summary, tips = tips_map.get(
        dominant_region,
        (
            "Dengeli cilt hijyeni ve düzenli güneş koruması, tüm yüz bölgelerinde cilt bariyerini destekler.",
            [
                "Lezyonları sıkmaktan veya koparmaktan kesinlikle kaçının; bu durum iz ve kızarıklık riskini artırır.",
                "Yastık kılıfı ve telefon ekranı gibi yüzle sık temas eden yüzeyleri düzenli temizleyin.",
                "Yeni bir dermokozmetik ürüne başlarken aynı anda birden fazla aktif eklemek yerine tek tek deneyin.",
            ],
        ),
    )

    return RegionalTip(
        region_key=dominant_region,
        region_name_tr=region_name_tr,
        lesion_count=count,
        summary=summary,
        tips=tips,
    )

