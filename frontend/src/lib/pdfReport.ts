import { jsPDF } from "jspdf";
import { AnalyzeResponse, DISCLAIMER_TR } from "@/types/analysis";

async function loadFontBase64(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, Array.from(chunk));
    }
    return btoa(binary);
  } catch {
    return null;
  }
}

function sanitizeFallbackText(text: string): string {
  return text
    .replace(/ğ/g, "g")
    .replace(/Ğ/g, "G")
    .replace(/ü/g, "u")
    .replace(/Ü/g, "U")
    .replace(/ş/g, "s")
    .replace(/Ş/g, "S")
    .replace(/ı/g, "i")
    .replace(/İ/g, "I")
    .replace(/ö/g, "o")
    .replace(/Ö/g, "O")
    .replace(/ç/g, "c")
    .replace(/Ç/g, "C");
}

export async function generateDermAIPdfReport(data: AnalyzeResponse): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // Attempt to register UTF-8 Turkish-capable DejaVuSans fonts from /public/fonts
  const regularB64 = await loadFontBase64("/fonts/DejaVuSans.ttf");
  const boldB64 = await loadFontBase64("/fonts/DejaVuSans-Bold.ttf");
  let unicodeReady = false;

  if (regularB64) {
    doc.addFileToVFS("DejaVuSans.ttf", regularB64);
    doc.addFont("DejaVuSans.ttf", "DejaVuSans", "normal");
    if (boldB64) {
      doc.addFileToVFS("DejaVuSans-Bold.ttf", boldB64);
      doc.addFont("DejaVuSans-Bold.ttf", "DejaVuSans", "bold");
    } else {
      doc.addFont("DejaVuSans.ttf", "DejaVuSans", "bold");
    }
    doc.setFont("DejaVuSans", "normal");
    unicodeReady = true;
  }

  const txt = (s: string) => (unicodeReady ? s : sanitizeFallbackText(s));
  const setFontStyle = (weight: "normal" | "bold") => {
    doc.setFont(unicodeReady ? "DejaVuSans" : "helvetica", weight);
  };

  let y = 0;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 24) {
      drawFooter();
      doc.addPage();
      y = 16;
    }
  };

  const drawFooter = () => {
    const footerY = pageHeight - 16;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, footerY - 3, contentWidth, 12, 2, 2, "FD");
    setFontStyle("bold");
    doc.setFontSize(6.5);
    doc.setTextColor(15, 23, 42);
    doc.text(txt("YASAL VE EĞİTİM UYARISI:"), margin + 2.5, footerY + 1);
    setFontStyle("normal");
    doc.setTextColor(71, 85, 105);
    const wrapped = doc.splitTextToSize(txt(data.disclaimer || DISCLAIMER_TR), contentWidth - 5);
    doc.text(wrapped, margin + 2.5, footerY + 4.5);
  };

  // === TOP BRAND HEADER ===
  doc.setFillColor(15, 23, 42); // #0F172A
  doc.rect(0, 0, pageWidth, 30, "F");
  doc.setFillColor(13, 148, 136); // #0D9488 accent bar
  doc.rect(0, 29, pageWidth, 2, "F");

  setFontStyle("bold");
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text("dermAI", margin, 13);

  setFontStyle("normal");
  doc.setFontSize(9.5);
  doc.setTextColor(204, 251, 241);
  doc.text(txt("Akıllı Akne Analizi ve Kişiselleştirilmiş Cilt Koçu Raporu"), margin, 20.5);

  const nowStr = new Date().toLocaleString("tr-TR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text(txt(`Rapor No: ${data.analysis_id}`), pageWidth - margin, 12, { align: "right" });
  doc.text(txt(`Tarih: ${nowStr}`), pageWidth - margin, 17.5, { align: "right" });
  doc.text(txt(`İşlem Süresi: ${data.processing_time_ms} ms`), pageWidth - margin, 23, {
    align: "right",
  });

  y = 38;

  // === SECTION 1: 3 ANALYSIS IMAGES ===
  setFontStyle("bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(txt("1. Görüntü Ön İşleme ve Yapay Zeka Tespit Katmanları"), margin, y);
  y += 4;

  const imgGap = 4;
  const imgW = (contentWidth - imgGap * 2) / 3;
  const imgH = imgW * 1.08;

  const visualLayers = [
    { title: "Orijinal Yüz (Kırpılmış)", src: data.original_cropped },
    { title: "CLAHE Işık Normalizasyonu", src: data.clahe_preprocessed },
    { title: "dermAI Lezyon Tespiti", src: data.ai_detected_boxes },
  ];

  visualLayers.forEach((layer, idx) => {
    const x = margin + idx * (imgW + imgGap);
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(x, y, imgW, imgH + 7, 2, 2, "FD");
    try {
      doc.addImage(layer.src, "JPEG", x + 1, y + 1, imgW - 2, imgH - 1);
    } catch {
      // skip if malformed
    }
    setFontStyle("bold");
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(txt(layer.title), x + imgW / 2, y + imgH + 4.5, { align: "center" });
  });

  y += imgH + 13;

  // === SECTION 2: CLINICAL METRICS SUMMARY ===
  ensureSpace(40);
  setFontStyle("bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(txt("2. Klinik Özet ve Bölgesel Dağılım"), margin, y);
  y += 4.5;

  const cardGap = 4;
  const cardW = (contentWidth - cardGap * 2) / 3;
  const summaryCards = [
    {
      label: "IGA Şiddet Skoru",
      value: data.iga_score.label,
      sub: `Derece ${data.iga_score.grade}/3`,
    },
    {
      label: "Toplam Tespit Edilen Lezyon",
      value: `${data.total_lesions} Adet`,
      sub: `Yoğun Bölge: ${data.dominant_region_tr}`,
    },
    {
      label: "Kızarıklık / İnflamasyon (LAB a)",
      value: `%${data.redness_percentage.toFixed(1)}`,
      sub: `Seviye: ${data.redness_level}`,
    },
  ];

  summaryCards.forEach((c, idx) => {
    const x = margin + idx * (cardW + cardGap);
    doc.setFillColor(240, 253, 250);
    doc.setDrawColor(153, 246, 228);
    doc.roundedRect(x, y, cardW, 20, 2, 2, "FD");
    setFontStyle("normal");
    doc.setFontSize(7);
    doc.setTextColor(15, 118, 110);
    doc.text(txt(c.label), x + 3, y + 5.5);
    setFontStyle("bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(txt(c.value), x + 3, y + 12.5);
    setFontStyle("normal");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(txt(c.sub), x + 3, y + 17.5);
  });

  y += 24;

  // Regional distribution strip
  const regions = [
    { label: "Alın", count: data.regional_distribution.forehead, pct: data.regional_percentages.forehead ?? 0 },
    { label: "Sağ Yanak", count: data.regional_distribution.right_cheek, pct: data.regional_percentages.right_cheek ?? 0 },
    { label: "Sol Yanak", count: data.regional_distribution.left_cheek, pct: data.regional_percentages.left_cheek ?? 0 },
    { label: "Çene", count: data.regional_distribution.chin, pct: data.regional_percentages.chin ?? 0 },
  ];

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, "FD");
  const colW = contentWidth / 4;
  regions.forEach((r, idx) => {
    const rx = margin + idx * colW + 3;
    setFontStyle("bold");
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(txt(`${r.label}: ${r.count} (%${r.pct})`), rx, y + 8.5);
  });

  y += 19;

  // === SECTION 3: TIMELINE ===
  ensureSpace(44);
  setFontStyle("bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    txt(`3. Tahmini Bakım Takvimi (${data.estimated_timeline.duration_label})`),
    margin,
    y
  );
  y += 4.5;

  setFontStyle("normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const cycleLines = doc.splitTextToSize(txt(data.estimated_timeline.cycle_note), contentWidth);
  doc.text(cycleLines, margin, y);
  y += cycleLines.length * 4 + 2;

  for (const goal of data.estimated_timeline.monthly_goals) {
    ensureSpace(16);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    const outLines = doc.splitTextToSize(
      txt(`${goal.focus} — ${goal.expected_outcome}`),
      contentWidth - 8
    );
    const boxH = 8 + outLines.length * 3.8;
    doc.roundedRect(margin, y, contentWidth, boxH, 1.5, 1.5, "FD");
    setFontStyle("bold");
    doc.setFontSize(8.5);
    doc.setTextColor(13, 148, 136);
    doc.text(txt(`${goal.month_label}: ${goal.title}`), margin + 3, y + 5);
    setFontStyle("normal");
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(outLines, margin + 3, y + 9.5);
    y += boxH + 2.5;
  }

  y += 3;

  // === SECTION 4: AM & PM ROUTINES ===
  const renderRoutineSection = (sectionTitle: string, steps: AnalyzeResponse["am_routine"]) => {
    ensureSpace(24);
    setFontStyle("bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(txt(sectionTitle), margin, y);
    y += 5;

    for (const step of steps) {
      const instrLines = doc.splitTextToSize(txt(step.instructions), contentWidth - 8);
      const stepH = 13.5 + instrLines.length * 3.7;
      ensureSpace(stepH + 3);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, y, contentWidth, stepH, 1.8, 1.8, "FD");

      setFontStyle("bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(txt(`${step.step_number}. ${step.title}`), margin + 3, y + 5);

      doc.setTextColor(13, 148, 136);
      doc.setFontSize(7.5);
      doc.text(txt(step.duration_label), pageWidth - margin - 3, y + 5, { align: "right" });

      setFontStyle("bold");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 118, 110);
      doc.text(txt(`Etken Madde: ${step.active_ingredient}`), margin + 3, y + 9.5);

      setFontStyle("normal");
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text(instrLines, margin + 3, y + 13.5);

      y += stepH + 2.5;
    }
    y += 3;
  };

  renderRoutineSection("4. Sabah (AM) Dermokozmetik Bakım Rutini", data.am_routine);
  renderRoutineSection("5. Akşam (PM) Dermokozmetik Bakım Rutini", data.pm_routine);

  // === SECTION 6: REGIONAL LIFESTYLE TIPS ===
  ensureSpace(32);
  setFontStyle("bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    txt(`6. Bölgesel Yaşam Tarzı Bilgilendirmesi (${data.regional_tips.region_name_tr})`),
    margin,
    y
  );
  y += 5;

  setFontStyle("normal");
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  const sumLines = doc.splitTextToSize(txt(data.regional_tips.summary), contentWidth);
  doc.text(sumLines, margin, y);
  y += sumLines.length * 4 + 2;

  for (const tip of data.regional_tips.tips) {
    const tipLines = doc.splitTextToSize(txt(`• ${tip}`), contentWidth - 4);
    ensureSpace(tipLines.length * 4 + 2);
    doc.text(tipLines, margin + 2, y);
    y += tipLines.length * 4 + 1.5;
  }

  // Draw mandatory legal disclaimer footer on the final page
  drawFooter();

  const filename = `dermAI-Cilt-Analiz-Raporu-${data.analysis_id}.pdf`;

  // On Android/Mobile WebViews, prefer native Web Share Sheet with PDF file if supported
  try {
    const pdfBlob = doc.output("blob");
    const pdfFile = new File([pdfBlob], filename, { type: "application/pdf" });
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };
    const isMobileUA = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobileUA && nav.share && nav.canShare && nav.canShare({ files: [pdfFile] })) {
      await nav.share({
        title: "dermAI Cilt Analiz Raporu",
        text: `dermAI analiz raporu (${data.analysis_id})`,
        files: [pdfFile],
      });
      return;
    }
  } catch {
    // Fall back to direct file save below
  }

  doc.save(filename);
}
