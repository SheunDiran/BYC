import type { KnowledgeArticle } from '../data/knowledgeArticles.ts';

/**
 * Normalizes typography so standard WinAnsi PDF fonts never emit missing-glyph boxes.
 */
export function sanitizePdfText(input: string): string {
  return String(input || '')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function buildArticlePdfFilename(slug: string): string {
  const safeSlug = String(slug || 'knowledge-feature')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${safeSlug || 'knowledge-feature'}-beyond-the-classroom.pdf`;
}

export function estimatePdfSectionTitles(article: KnowledgeArticle): string[] {
  return article.sections.map((s) => `${s.number}. ${s.shortTitle}`);
}
