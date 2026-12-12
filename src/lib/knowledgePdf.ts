import { jsPDF } from 'jspdf';
import { KNOWLEDGE_MEDIA_MAP } from '../components/knowledge/knowledgeMedia.ts';
import type {
  KnowledgeArticle,
  SectionImageKey,
  VisualEmbedKey,
} from '../data/knowledgeArticles.ts';
import {
  buildArticlePdfFilename,
  estimatePdfSectionTitles,
  sanitizePdfText,
} from './knowledgePdfHelpers.ts';

export { buildArticlePdfFilename, estimatePdfSectionTitles, sanitizePdfText };

type RGB = [number, number, number];

const PAGE_W = 210; // A4 width (mm)
const PAGE_H = 297; // A4 height (mm)
const MARGIN_X = 22;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 166mm
const HEADER_Y = 14;
const CONTENT_TOP_Y = 25;
const CONTENT_BOTTOM_Y = PAGE_H - 22;

const PALETTE = {
  forestDark: [6, 35, 27] as RGB,
  emerald: [15, 118, 110] as RGB,
  emeraldSoft: [236, 253, 245] as RGB,
  mintLight: [167, 243, 208] as RGB,
  coral: [255, 107, 74] as RGB,
  gold: [201, 162, 77] as RGB,
  creamBg: [252, 250, 245] as RGB,
  coverPaper: [248, 243, 234] as RGB,
  sandQuote: [243, 237, 226] as RGB,
  sandRule: [214, 206, 190] as RGB,
  ink: [28, 25, 23] as RGB,
  inkMuted: [87, 83, 78] as RGB,
  white: [255, 255, 255] as RGB,
  indigo: [57, 72, 216] as RGB,
};

const SDG_BADGES: { num: string; label: string; color: RGB }[] = [
  { num: '01', label: 'No Poverty', color: [229, 36, 59] },
  { num: '02', label: 'Zero Hunger', color: [221, 166, 58] },
  { num: '03', label: 'Good Health', color: [76, 159, 56] },
  { num: '04', label: 'Quality Ed.', color: [197, 25, 45] },
  { num: '05', label: 'Gender Eq.', color: [255, 58, 33] },
  { num: '06', label: 'Clean Water', color: [38, 189, 226] },
  { num: '07', label: 'Clean Energy', color: [252, 195, 11] },
  { num: '08', label: 'Decent Work', color: [162, 25, 66] },
  { num: '09', label: 'Innovation', color: [253, 105, 37] },
  { num: '10', label: 'Reduced Ineq.', color: [221, 19, 103] },
  { num: '11', label: 'Cities', color: [253, 157, 36] },
  { num: '12', label: 'Consumption', color: [191, 139, 46] },
  { num: '13', label: 'Climate', color: [63, 126, 68] },
  { num: '14', label: 'Water Life', color: [10, 151, 217] },
  { num: '15', label: 'Land Life', color: [86, 192, 43] },
  { num: '16', label: 'Peace & Just.', color: [0, 104, 157] },
  { num: '17', label: 'Partnerships', color: [25, 72, 106] },
];

const GEMSTONES: { name: string; trait: string; color: RGB }[] = [
  { name: 'Diamond', trait: 'Communication', color: [14, 116, 144] },
  { name: 'Ruby', trait: 'Emotional IQ', color: [190, 18, 60] },
  { name: 'Sapphire', trait: 'Mediation', color: [29, 78, 216] },
  { name: 'Emerald', trait: 'Collaboration', color: [15, 118, 110] },
  { name: 'Pearl', trait: 'Service', color: [146, 114, 62] },
  { name: 'Onyx', trait: 'Resilience', color: [39, 39, 42] },
  { name: 'Alexandrite', trait: 'Creativity', color: [109, 40, 217] },
];

interface LoadedPlate {
  dataUrl: string;
  width: number;
  height: number;
}

async function loadImagePlate(src: string, targetAspect = 16 / 9): Promise<LoadedPlate | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || 1600;
        const naturalH = img.naturalHeight || 900;
        const naturalAspect = naturalW / naturalH;

        // Center-crop cleanly to target aspect ratio so plates never stretch or distort
        let sx = 0;
        let sy = 0;
        let sWidth = naturalW;
        let sHeight = naturalH;

        if (naturalAspect > targetAspect) {
          sWidth = Math.round(naturalH * targetAspect);
          sx = Math.round((naturalW - sWidth) / 2);
        } else if (naturalAspect < targetAspect) {
          sHeight = Math.round(naturalW / targetAspect);
          sy = Math.round((naturalH - sHeight) / 2);
        }

        const outW = 1440;
        const outH = Math.round(outW / targetAspect);
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, outW, outH);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        resolve({ dataUrl, width: outW, height: outH });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function preloadArticleMedia(
  article: KnowledgeArticle
): Promise<Partial<Record<SectionImageKey, LoadedPlate>>> {
  const keys = new Set<SectionImageKey>([
    article.coverImageKey,
    ...article.sections.map((s) => s.imageKey),
  ]);

  const entries = await Promise.all(
    Array.from(keys).map(async (key) => {
      const media = KNOWLEDGE_MEDIA_MAP[key];
      if (!media?.src) return [key, null] as const;
      const plate = await loadImagePlate(media.src, key === article.coverImageKey ? 16 / 10 : 16 / 9);
      return [key, plate] as const;
    })
  );

  const map: Partial<Record<SectionImageKey, LoadedPlate>> = {};
  for (const [key, plate] of entries) {
    if (plate) map[key] = plate;
  }
  return map;
}

function paintEditorialPaper(doc: jsPDF) {
  doc.setFillColor(...PALETTE.creamBg);
  doc.rect(0, 0, PAGE_W, PAGE_H, 'F');
}

function drawVisualEmbedPlate(
  doc: jsPDF,
  embedKey: VisualEmbedKey,
  startY: number
): number {
  const boxX = MARGIN_X;
  const boxW = CONTENT_W;

  if (embedKey === 'sdgs-17') {
    const boxH = 54;
    doc.setFillColor(...PALETTE.white);
    doc.setDrawColor(...PALETTE.sandRule);
    doc.setLineWidth(0.3);
    doc.roundedRect(boxX, startY, boxW, boxH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.emerald);
    doc.text('EXHIBIT 01  |  17 SUSTAINABLE DEVELOPMENT GOALS (UN 2030 AGENDA)', boxX + 5, startY + 7);

    const cols = 6;
    const gap = 2.2;
    const padX = 5;
    const cellW = (boxW - padX * 2 - gap * (cols - 1)) / cols;
    const cellH = 11.5;

    SDG_BADGES.forEach((goal, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = boxX + padX + col * (cellW + gap);
      const cy = startY + 11 + row * (cellH + 2.2);

      doc.setFillColor(...goal.color);
      doc.roundedRect(cx, cy, cellW, cellH, 1.4, 1.4, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(255, 255, 255);
      doc.text(goal.num, cx + 1.8, cy + 4.4);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.text(goal.label, cx + 1.8, cy + 8.8);
    });

    return startY + boxH + 7;
  }

  if (embedKey === 'five-ps') {
    const boxH = 34;
    doc.setFillColor(...PALETTE.emeraldSoft);
    doc.setDrawColor(...PALETTE.emerald);
    doc.setLineWidth(0.25);
    doc.roundedRect(boxX, startY, boxW, boxH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.emerald);
    doc.text('EXHIBIT 02  |  THE FIVE Ps SUSTAINABLE FRAMEWORK', boxX + 5, startY + 7);

    const fivePs = [
      { title: 'People', sub: 'Dignity & equality' },
      { title: 'Planet', sub: 'Climate & nature' },
      { title: 'Prosperity', sub: 'Shared opportunity' },
      { title: 'Peace', sub: 'Fair institutions' },
      { title: 'Partnership', sub: 'Collective action' },
    ];
    const gap = 2.5;
    const padX = 5;
    const colW = (boxW - padX * 2 - gap * 4) / 5;

    fivePs.forEach((p, idx) => {
      const px = boxX + padX + idx * (colW + gap);
      const py = startY + 11;
      doc.setFillColor(...PALETTE.white);
      doc.setDrawColor(...PALETTE.sandRule);
      doc.roundedRect(px, py, colW, 17, 1.8, 1.8, 'FD');

      doc.setFont('times', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...PALETTE.forestDark);
      doc.text(p.title, px + colW / 2, py + 7.2, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(...PALETTE.inkMuted);
      doc.text(p.sub, px + colW / 2, py + 12.6, { align: 'center' });
    });

    return startY + boxH + 7;
  }

  if (embedKey === 'self-leadership-circle') {
    const boxH = 48;
    doc.setFillColor(...PALETTE.white);
    doc.setDrawColor(...PALETTE.sandRule);
    doc.setLineWidth(0.3);
    doc.roundedRect(boxX, startY, boxW, boxH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.emerald);
    doc.text('EXHIBIT 03  |  LEADING YOURSELF: THE GOLDEN CIRCLE', boxX + 5, startY + 7);

    // Concentric rings on left
    const cx = boxX + 30;
    const cy = startY + 27;

    doc.setFillColor(235, 241, 240);
    doc.setDrawColor(...PALETTE.sandRule);
    doc.circle(cx, cy, 16.5, 'FD');

    doc.setFillColor(209, 250, 229);
    doc.setDrawColor(...PALETTE.emerald);
    doc.circle(cx, cy, 11.2, 'FD');

    doc.setFillColor(...PALETTE.forestDark);
    doc.circle(cx, cy, 6.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...PALETTE.white);
    doc.text('WHY', cx, cy + 1, { align: 'center' });

    // Legend on right
    const rx = boxX + 56;
    const rows = [
      { tag: 'WHY  — Purpose & Conviction', desc: 'The deeper cause behind your initiative before titles or applause.' },
      { tag: 'HOW  — Daily Integrity & Discipline', desc: 'Keeping commitments, managing emotions, and overcoming resistance.' },
      { tag: 'WHAT — Visible Work & Projects', desc: 'Tangible programmes, roles, and execution others can trust.' },
    ];
    rows.forEach((row, i) => {
      const ry = startY + 14.5 + i * 11;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...PALETTE.forestDark);
      doc.text(sanitizePdfText(row.tag), rx, ry);

      doc.setFont('times', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...PALETTE.inkMuted);
      doc.text(sanitizePdfText(row.desc), rx, ry + 4.3);
    });

    return startY + boxH + 7;
  }

  if (embedKey === 'seven-gemstones') {
    const boxH = 42;
    doc.setFillColor(...PALETTE.white);
    doc.setDrawColor(...PALETTE.sandRule);
    doc.setLineWidth(0.3);
    doc.roundedRect(boxX, startY, boxW, boxH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.emerald);
    doc.text('EXHIBIT 04  |  SEVEN GEMSTONE TEAMS — COLLECTIVE LEADERSHIP VIRTUES', boxX + 5, startY + 7);

    const padX = 5;
    const gap = 2;
    const colW = (boxW - padX * 2 - gap * 6) / 7;

    GEMSTONES.forEach((gem, idx) => {
      const gx = boxX + padX + idx * (colW + gap);
      const gy = startY + 11.5;

      doc.setFillColor(...PALETTE.creamBg);
      doc.setDrawColor(...PALETTE.sandRule);
      doc.roundedRect(gx, gy, colW, 24.5, 2, 2, 'FD');

      doc.setFillColor(...gem.color);
      doc.circle(gx + colW / 2, gy + 6.5, 3.2, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...PALETTE.ink);
      doc.text(gem.name, gx + colW / 2, gy + 14.5, { align: 'center' });

      doc.setFont('times', 'italic');
      doc.setFontSize(6.6);
      doc.setTextColor(...PALETTE.inkMuted);
      doc.text(gem.trait, gx + colW / 2, gy + 19.8, { align: 'center' });
    });

    return startY + boxH + 7;
  }

  if (embedKey === 'leadership-stories') {
    const boxH = 38;
    doc.setFillColor(...PALETTE.sandQuote);
    doc.setDrawColor(...PALETTE.sandRule);
    doc.setLineWidth(0.3);
    doc.roundedRect(boxX, startY, boxW, boxH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.emerald);
    doc.text('EXHIBIT 05  |  RESOURCEFULNESS IN ACTION — TWO STORIES', boxX + 5, startY + 7);

    const halfW = (boxW - 15) / 2;
    const cards = [
      {
        title: 'Wangari Maathai (Kenya)',
        body: 'Built community-led environmental restoration from local tree-planting circles into a national civic movement.',
      },
      {
        title: 'William Kamkwamba (Malawi)',
        body: 'Used curiosity, salvage materials, and library books to build wind energy for his village when resources were scarce.',
      },
    ];

    cards.forEach((c, idx) => {
      const cx = boxX + 5 + idx * (halfW + 5);
      const cy = startY + 11;
      doc.setFillColor(...PALETTE.white);
      doc.roundedRect(cx, cy, halfW, 22, 2, 2, 'F');

      doc.setFont('times', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...PALETTE.forestDark);
      doc.text(sanitizePdfText(c.title), cx + 3.5, cy + 6);

      doc.setFont('times', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...PALETTE.inkMuted);
      const lines = doc.splitTextToSize(sanitizePdfText(c.body), halfW - 7) as string[];
      doc.text(lines, cx + 3.5, cy + 11);
    });

    return startY + boxH + 7;
  }

  // 'purpose-to-impact'
  const boxH = 38;
  doc.setFillColor(...PALETTE.forestDark);
  doc.roundedRect(boxX, startY, boxW, boxH, 3, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...PALETTE.mintLight);
  doc.text('EXHIBIT 06  |  THE LEADERSHIP COMPASS: PURPOSE -> PEOPLE -> ACTION -> IMPACT', boxX + 5, startY + 7.5);

  const stages = [
    { step: '01 PURPOSE', text: 'Why we lead' },
    { step: '02 PEOPLE', text: 'Trust & service' },
    { step: '03 ACTION', text: 'Disciplined execution' },
    { step: '04 IMPACT', text: 'Built to outlast' },
  ];
  const gap = 5.5;
  const padX = 5;
  const cardW = (boxW - padX * 2 - gap * 3) / 4;

  stages.forEach((st, idx) => {
    const sx = boxX + padX + idx * (cardW + gap);
    const sy = startY + 12.5;
    doc.setFillColor(12, 54, 43);
    doc.setDrawColor(52, 211, 153);
    doc.setLineWidth(0.25);
    doc.roundedRect(sx, sy, cardW, 19, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...PALETTE.mintLight);
    doc.text(st.step, sx + cardW / 2, sy + 7.5, { align: 'center' });

    doc.setFont('times', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...PALETTE.white);
    doc.text(st.text, sx + cardW / 2, sy + 13.5, { align: 'center' });

    if (idx < stages.length - 1) {
      const ax1 = sx + cardW + 1;
      const ax2 = sx + cardW + gap - 1;
      const ay = sy + 9.5;
      doc.setDrawColor(...PALETTE.coral);
      doc.setLineWidth(0.5);
      doc.line(ax1, ay, ax2, ay);
    }
  });

  return startY + boxH + 7;
}

export async function downloadKnowledgeArticlePdf(article: KnowledgeArticle): Promise<void> {
  const plates = await preloadArticleMedia(article);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  doc.setProperties({
    title: sanitizePdfText(article.title),
    subject: sanitizePdfText(article.categoryLabel),
    author: 'Beyond the Classroom Editorial',
    creator: 'Beyond the Classroom — Knowledge Hub',
  });

  // ---------------------------------------------------------------------------
  // PAGE 1 PLACEHOLDER (filled cleanly once real chapter pages are known!)
  // ---------------------------------------------------------------------------
  paintEditorialPaper(doc);

  const chapterStartPages: Record<string, number> = {};
  const pageSectionHeaders: Record<number, string> = {};

  let cursorY = CONTENT_TOP_Y;

  const openNewInteriorPage = (headerTitle: string) => {
    doc.addPage();
    paintEditorialPaper(doc);
    const pageNum = doc.getNumberOfPages();
    pageSectionHeaders[pageNum] = headerTitle;
    cursorY = CONTENT_TOP_Y;
  };

  const ensureSpace = (neededMm: number, headerTitle: string) => {
    if (cursorY + neededMm > CONTENT_BOTTOM_Y) {
      openNewInteriorPage(headerTitle);
    }
  };

  // ---------------------------------------------------------------------------
  // RENDER FULL ARTICLE CHAPTERS, EMBEDDED PHOTO PLATES & VECTOR EXHIBITS
  // ---------------------------------------------------------------------------
  article.sections.forEach((section, secIdx) => {
    openNewInteriorPage(`Chapter ${section.number}  ·  ${section.shortTitle}`);
    chapterStartPages[section.id] = doc.getNumberOfPages();

    // Chapter Opener Masthead
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...PALETTE.emerald);
    doc.text(`CHAPTER ${section.number}`, MARGIN_X, cursorY);

    doc.setDrawColor(...PALETTE.gold);
    doc.setLineWidth(0.6);
    doc.line(MARGIN_X, cursorY + 2.6, MARGIN_X + 22, cursorY + 2.6);
    cursorY += 8.5;

    // Chapter Title
    doc.setFont('times', 'bold');
    doc.setFontSize(19.5);
    doc.setTextColor(...PALETTE.forestDark);
    const titleLines = doc.splitTextToSize(sanitizePdfText(section.title), CONTENT_W) as string[];
    for (const line of titleLines) {
      doc.text(line, MARGIN_X, cursorY);
      cursorY += 7.8;
    }

    // Chapter Intro Note
    cursorY += 1;
    doc.setFont('times', 'italic');
    doc.setFontSize(10.5);
    doc.setTextColor(...PALETTE.inkMuted);
    const introLines = doc.splitTextToSize(sanitizePdfText(section.introNote), CONTENT_W) as string[];
    for (const line of introLines) {
      doc.text(line, MARGIN_X, cursorY);
      cursorY += 5.1;
    }
    cursorY += 4.5;

    // Chapter High-Resolution Embedded Photograph Plate
    const plate = plates[section.imageKey];
    if (plate) {
      const plateW = CONTENT_W;
      const plateH = Math.round((plateW * 9) / 16); // ~93mm -> keep concise ~84mm for rhythm
      const displayH = Math.min(82, plateH);
      ensureSpace(displayH + 16, `Chapter ${section.number}  ·  ${section.shortTitle}`);

      // Outer subtle gallery mat
      doc.setFillColor(...PALETTE.white);
      doc.setDrawColor(...PALETTE.sandRule);
      doc.setLineWidth(0.35);
      doc.rect(MARGIN_X - 1, cursorY - 1, plateW + 2, displayH + 2, 'FD');
      doc.addImage(plate.dataUrl, 'JPEG', MARGIN_X, cursorY, plateW, displayH, undefined, 'FAST');

      cursorY += displayH + 5.5;
      doc.setFont('times', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(...PALETTE.inkMuted);
      const captionLines = doc.splitTextToSize(
        sanitizePdfText(section.imageCaption),
        CONTENT_W
      ) as string[];
      for (const cLine of captionLines) {
        doc.text(cLine, MARGIN_X, cursorY);
        cursorY += 4.2;
      }
      cursorY += 5.5;
    }

    // Render Paragraphs + Pull Quotes + Visual Exhibits
    section.paragraphs.forEach((para, pIdx) => {
      const cleanText = sanitizePdfText(para.text);
      const headerLabel = `Chapter ${section.number}  ·  ${section.shortTitle}`;

      if (para.emphasisStatement) {
        doc.setFont('times', 'bold');
        doc.setFontSize(15);
        const lines = doc.splitTextToSize(cleanText, CONTENT_W - 22) as string[];
        const boxH = lines.length * 7.2 + 18;
        ensureSpace(boxH + 6, headerLabel);

        cursorY += 2;
        doc.setFillColor(...PALETTE.forestDark);
        doc.roundedRect(MARGIN_X, cursorY, CONTENT_W, boxH, 3.5, 3.5, 'F');

        doc.setFillColor(...PALETTE.coral);
        doc.rect(MARGIN_X + 11, cursorY + 7, 16, 0.9, 'F');

        doc.setTextColor(...PALETTE.white);
        let qY = cursorY + 14.5;
        for (const line of lines) {
          doc.text(line, MARGIN_X + CONTENT_W / 2, qY, { align: 'center' });
          qY += 7.2;
        }
        cursorY += boxH + 7;
      } else if (para.pullQuote) {
        doc.setFont('times', 'bolditalic');
        doc.setFontSize(12.2);
        const lines = doc.splitTextToSize(cleanText, CONTENT_W - 20) as string[];
        const boxH = lines.length * 6.1 + 14;
        ensureSpace(boxH + 6, headerLabel);

        cursorY += 2;
        doc.setFillColor(...PALETTE.sandQuote);
        doc.roundedRect(MARGIN_X, cursorY, CONTENT_W, boxH, 2.5, 2.5, 'F');

        doc.setDrawColor(...PALETTE.gold);
        doc.setLineWidth(0.5);
        doc.line(MARGIN_X + 6, cursorY, MARGIN_X + CONTENT_W - 6, cursorY);
        doc.line(MARGIN_X + 6, cursorY + boxH, MARGIN_X + CONTENT_W - 6, cursorY + boxH);

        doc.setTextColor(...PALETTE.forestDark);
        let qY = cursorY + 9.5;
        for (const line of lines) {
          doc.text(line, MARGIN_X + CONTENT_W / 2, qY, { align: 'center' });
          qY += 6.1;
        }
        cursorY += boxH + 6.5;
      } else if (secIdx === 0 && pIdx === 0 && cleanText.length > 20) {
        // Editorial Drop Cap for the opening narrative paragraph
        const firstChar = cleanText.charAt(0);
        const restText = cleanText.slice(1);
        const dropW = 11.5;

        doc.setFont('times', 'normal');
        doc.setFontSize(10.8);
        const wrappedSide = doc.splitTextToSize(restText, CONTENT_W - dropW) as string[];
        const firstTwoLines = wrappedSide.slice(0, 2);
        const remainingJoined = wrappedSide.slice(2).join(' ');
        const remainingFullLines = remainingJoined
          ? (doc.splitTextToSize(remainingJoined, CONTENT_W) as string[])
          : [];

        ensureSpace(22, headerLabel);

        // Draw Drop Cap
        doc.setFont('times', 'bold');
        doc.setFontSize(28);
        doc.setTextColor(...PALETTE.emerald);
        doc.text(firstChar, MARGIN_X, cursorY + 7.2);

        doc.setFont('times', 'normal');
        doc.setFontSize(10.8);
        doc.setTextColor(...PALETTE.ink);

        firstTwoLines.forEach((line, lIdx) => {
          doc.text(line, MARGIN_X + dropW, cursorY + lIdx * 5.6);
        });
        cursorY += Math.max(firstTwoLines.length, 2) * 5.6;

        for (const line of remainingFullLines) {
          ensureSpace(6, headerLabel);
          doc.text(line, MARGIN_X, cursorY);
          cursorY += 5.6;
        }
        cursorY += 3.6;
      } else {
        doc.setFont('times', 'normal');
        doc.setFontSize(10.8);
        doc.setTextColor(...PALETTE.ink);
        const lines = doc.splitTextToSize(cleanText, CONTENT_W) as string[];
        for (const line of lines) {
          ensureSpace(6, headerLabel);
          doc.text(line, MARGIN_X, cursorY);
          cursorY += 5.6;
        }
        cursorY += 3.4;
      }

      if (para.embedAfter) {
        const neededMap: Record<VisualEmbedKey, number> = {
          'sdgs-17': 62,
          'five-ps': 42,
          'self-leadership-circle': 56,
          'seven-gemstones': 50,
          'leadership-stories': 46,
          'purpose-to-impact': 46,
        };
        ensureSpace(neededMap[para.embedAfter] || 52, headerLabel);
        cursorY = drawVisualEmbedPlate(doc, para.embedAfter, cursorY + 1);
      }
    });
  });

  // ---------------------------------------------------------------------------
  // CLOSING REFLECTION & MONOGRAPH COLOPHON BACK PLATE
  // ---------------------------------------------------------------------------
  openNewInteriorPage('Reader Reflection & Monograph Colophon');

  doc.setFillColor(...PALETTE.forestDark);
  doc.roundedRect(MARGIN_X, cursorY, CONTENT_W, 92, 4, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...PALETTE.mintLight);
  doc.text('READER WORKBOOK  ·  CARRY THIS FORWARD', MARGIN_X + 9, cursorY + 12);

  doc.setFont('times', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...PALETTE.white);
  doc.text('Four Questions Before Your Next Step', MARGIN_X + 9, cursorY + 22);

  const prompts = [
    '1. Notice: Which community or campus problem around you currently lacks ownership?',
    '2. Purpose: What is your real WHY behind stepping up — even without a title or budget?',
    '3. People: Who brings complementary gemstone strengths you need alongside your own?',
    '4. Continuity: If you stepped away in six months, would the work continue without you?',
  ];

  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(225, 244, 236);
  let py = cursorY + 34;
  for (const prompt of prompts) {
    const pLines = doc.splitTextToSize(sanitizePdfText(prompt), CONTENT_W - 18) as string[];
    for (const pl of pLines) {
      doc.text(pl, MARGIN_X + 9, py);
      py += 5.5;
    }
    py += 2.5;
  }

  cursorY += 106;

  // Editorial Colophon Box
  doc.setFillColor(...PALETTE.sandQuote);
  doc.setDrawColor(...PALETTE.sandRule);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN_X, cursorY, CONTENT_W, 56, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...PALETTE.emerald);
  doc.text('COLOPHON  ·  COLLECTOR EDITION', MARGIN_X + 8, cursorY + 11);

  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...PALETTE.forestDark);
  doc.text('Beyond the Classroom — Knowledge Hub', MARGIN_X + 8, cursorY + 20);

  doc.setFont('times', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(...PALETTE.inkMuted);
  const colophonText = sanitizePdfText(
    'Typeset directly from the interactive Knowledge Hub feature for student readers, leadership cohorts, and personal reflection. Pairs with the live student opportunity directory on Beyond the Classroom.'
  );
  const cLines = doc.splitTextToSize(colophonText, CONTENT_W - 16) as string[];
  doc.text(cLines, MARGIN_X + 8, cursorY + 28);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...PALETTE.ink);
  doc.text(
    sanitizePdfText(`Edition Words: ${article.wordCount.toLocaleString()}   ·   ${article.sections.length} Chapters   ·   Interactive Visual Exhibits Included`),
    MARGIN_X + 8,
    cursorY + 47
  );

  // ---------------------------------------------------------------------------
  // STAMP RUNNING HEADERS & FOOTERS ACROSS INTERIOR PAGES
  // ---------------------------------------------------------------------------
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p += 1) {
    doc.setPage(p);
    const headerTitle = pageSectionHeaders[p] || article.title || 'Knowledge Feature';

    // Top running header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...PALETTE.emerald);
    doc.text('BEYOND THE CLASSROOM', MARGIN_X, HEADER_Y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...PALETTE.inkMuted);
    doc.text(sanitizePdfText(headerTitle), PAGE_W - MARGIN_X, HEADER_Y, { align: 'right' });

    doc.setDrawColor(...PALETTE.sandRule);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, HEADER_Y + 3, PAGE_W - MARGIN_X, HEADER_Y + 3);

    // Bottom running footer
    doc.line(MARGIN_X, PAGE_H - 16, PAGE_W - MARGIN_X, PAGE_H - 16);
    doc.setFont('times', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(...PALETTE.inkMuted);
    doc.text(sanitizePdfText(article.categoryLabel), MARGIN_X, PAGE_H - 11);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...PALETTE.forestDark);
    doc.text(
      `${String(p).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`,
      PAGE_W - MARGIN_X,
      PAGE_H - 11,
      { align: 'right' }
    );
  }

  // ---------------------------------------------------------------------------
  // ART-DIRECTED COLLECTOR COVER PAGE (PAGE 1) WITH REAL PAGE NUMBERS
  // ---------------------------------------------------------------------------
  doc.setPage(1);

  // Warm archival bottom paper + Deep Forest Emerald editorial upper half
  doc.setFillColor(...PALETTE.coverPaper);
  doc.rect(0, 0, PAGE_W, PAGE_H, 'F');

  doc.setFillColor(...PALETTE.forestDark);
  doc.rect(0, 0, PAGE_W, 146, 'F');

  // Subtle geometric gold rule across the top edge
  doc.setFillColor(...PALETTE.gold);
  doc.rect(0, 0, PAGE_W, 2.2, 'F');

  // Top Masthead Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...PALETTE.mintLight);
  doc.text('BEYOND THE CLASSROOM   ·   KNOWLEDGE HUB MONOGRAPH', MARGIN_X, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...PALETTE.gold);
  doc.text('COLLECTOR EDITION', PAGE_W - MARGIN_X, 17, { align: 'right' });

  doc.setDrawColor(20, 74, 59);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, 21, PAGE_W - MARGIN_X, 21);

  // Category Kicker
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...PALETTE.coral);
  doc.text(sanitizePdfText(article.categoryLabel.toUpperCase()), MARGIN_X, 32);

  // Expressive Editorial Cover Headline
  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(...PALETTE.white);
  const coverTitleLines = doc.splitTextToSize(sanitizePdfText(article.title), CONTENT_W) as string[];
  let cY = 44;
  for (const line of coverTitleLines) {
    doc.text(line, MARGIN_X, cY);
    cY += 10.2;
  }

  // Accent divider
  doc.setFillColor(...PALETTE.coral);
  doc.rect(MARGIN_X, cY + 1, 24, 1.1, 'F');

  // Cover Subtitle
  doc.setFont('times', 'italic');
  doc.setFontSize(12);
  doc.setTextColor(218, 245, 232);
  const subLines = doc.splitTextToSize(sanitizePdfText(article.subtitle), CONTENT_W) as string[];
  let sY = cY + 9;
  for (const line of subLines) {
    doc.text(line, MARGIN_X, sY);
    sY += 5.8;
  }

  // Framed Hero Cover Photograph Bridging the Split Horizon!
  const coverPlate = plates[article.coverImageKey];
  const plateTopY = Math.max(106, sY + 5);
  const coverPlateW = CONTENT_W;
  const coverPlateH = Math.max(72, Math.min(88, 198 - plateTopY));

  if (coverPlate) {
    doc.setFillColor(...PALETTE.white);
    doc.setDrawColor(...PALETTE.sandRule);
    doc.setLineWidth(0.45);
    doc.rect(MARGIN_X - 1.5, plateTopY - 1.5, coverPlateW + 3, coverPlateH + 3, 'FD');
    doc.addImage(
      coverPlate.dataUrl,
      'JPEG',
      MARGIN_X,
      plateTopY,
      coverPlateW,
      coverPlateH,
      undefined,
      'FAST'
    );
  }

  // Editorial Abstract + Metrics + Accurate Table of Contents on Warm Ivory Lower Half
  let lowY = coverPlate ? plateTopY + coverPlateH + 11 : 158;

  doc.setFont('times', 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(...PALETTE.inkMuted);
  const descLines = doc.splitTextToSize(sanitizePdfText(article.editorialDescription), CONTENT_W) as string[];
  for (const line of descLines) {
    doc.text(line, MARGIN_X, lowY);
    lowY += 4.9;
  }

  lowY += 4;
  doc.setDrawColor(...PALETTE.sandRule);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, lowY, PAGE_W - MARGIN_X, lowY);
  lowY += 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...PALETTE.emerald);
  doc.text('IN THIS EDITION', MARGIN_X, lowY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...PALETTE.inkMuted);
  doc.text(
    sanitizePdfText(`${article.sections.length} Chapters  ·  ${article.wordCount.toLocaleString()} Words  ·  ${article.readingTimeMinutes} Min Read  ·  ${totalPages} Pages`),
    PAGE_W - MARGIN_X,
    lowY,
    { align: 'right' }
  );
  lowY += 6.5;

  article.sections.forEach((sec) => {
    const startPg = chapterStartPages[sec.id] || 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...PALETTE.emerald);
    doc.text(sec.number, MARGIN_X, lowY);

    doc.setFont('times', 'bold');
    doc.setFontSize(10.2);
    doc.setTextColor(...PALETTE.forestDark);
    doc.text(sanitizePdfText(sec.shortTitle), MARGIN_X + 10, lowY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...PALETTE.inkMuted);
    doc.text(`p. ${String(startPg).padStart(2, '0')}`, PAGE_W - MARGIN_X, lowY, { align: 'right' });

    lowY += 6.8;
  });

  // Cover Bottom Bar
  doc.setDrawColor(...PALETTE.sandRule);
  doc.line(MARGIN_X, PAGE_H - 16, PAGE_W - MARGIN_X, PAGE_H - 16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...PALETTE.forestDark);
  doc.text('BEYOND THE CLASSROOM  —  DISCOVER OPPORTUNITIES. GO FURTHER.', MARGIN_X, PAGE_H - 11);

  doc.setFont('times', 'italic');
  doc.setFontSize(8.2);
  doc.setTextColor(...PALETTE.inkMuted);
  doc.text('Complete illustrated digital monograph', PAGE_W - MARGIN_X, PAGE_H - 11, {
    align: 'right',
  });

  const pdfBlob = doc.output('blob');
  const { exportPdfBlob } = await import('./iosExport.ts');
  await exportPdfBlob(buildArticlePdfFilename(article.slug), pdfBlob, article.title);
}
