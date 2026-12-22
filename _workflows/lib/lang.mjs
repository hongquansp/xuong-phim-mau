// =============================================================================
// lang.mjs — Ngôn ngữ lời thoại của một tập + đếm âm tiết theo ngôn ngữ.
//
// Bản Node của pipelines/speech_lang.py — GIỮ LOGIC KHỚP NHAU
// (kiểm: node _workflows/bin/studio.mjs syllables --selftest).
//
// Ngôn ngữ của tập: brief `language:` → project.json `channel.language` → "vi".
// Đếm âm tiết (ước lượng thời lượng, đo tốc độ đọc, kiểm trùng lời video mẫu):
//   vi — mỗi chữ cách nhau bằng dấu cách là một âm tiết; số viết bằng chữ số ≈ 2 × số chữ số − 1 (như cũ).
//   en — mỗi từ đếm cụm nguyên âm có hiệu chỉnh (e câm, -es/-ed, n't); số đọc thành chữ tiếng Anh rồi đếm.
// Dấu ngừng trong cột Thoại đọc: [ngừng] hoặc [pause].
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import * as P from './paths.mjs';

export const PAUSE_RE = /\[(?:ngừng|pause)\]/giu;
export const SUPPORTED = ['vi', 'en'];
export const LANG_NAMES = { vi: 'tiếng Việt', en: 'tiếng Anh' };
const norm = (s) => String(s).normalize('NFC').toLowerCase();

/** Ngôn ngữ ghi trong frontmatter của một brief (chuỗi .md) — null nếu không có. */
export function briefLanguage(md) {
  const m = String(md ?? '').replace(/^﻿/, '').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---/);
  const lm = m && m[1].match(/^language:\s*["']?([A-Za-z]{2})/m);
  return lm ? lm[1].toLowerCase() : null;
}

/** Ngôn ngữ của một dự án (project.json → channel.language), mặc định "vi". */
export function projectLanguage(projectId) {
  if (!projectId) return 'vi';
  let lang = '';
  try { lang = String(P.loadProject(projectId)?.channel?.language ?? ''); } catch { lang = ''; }
  return /^[A-Za-z]{2}/.test(lang) ? lang.slice(0, 2).toLowerCase() : 'vi';
}

/** Ngôn ngữ lời thoại của tập (thư mục tập). */
export function episodeLanguage(epDir) {
  const briefP = path.join(epDir, '00_input_brief.md');
  if (fs.existsSync(briefP)) {
    const b = briefLanguage(fs.readFileSync(briefP, 'utf8'));
    if (b) return b;
  }
  return projectLanguage(P.projectOfDir(epDir)?.project);
}

// ---------------------------------------------------------------- tiếng Anh ---
const ONES = [2, 1, 1, 1, 1, 1, 1, 2, 1, 1]; // zero … nine
const TEENS = [1, 3, 1, 2, 2, 2, 2, 3, 2, 2]; // ten … nineteen
const TENS = [0, 0, 2, 2, 2, 2, 2, 3, 2, 2]; // –, –, twenty … ninety
const SCALES = [[1e9, 2], [1e6, 2], [1e3, 2]]; // billion, million, thousand

const under100 = (n) => (n < 10 ? ONES[n] : n < 20 ? TEENS[n - 10] : TENS[Math.floor(n / 10)] + (n % 10 ? ONES[n % 10] : 0));
const under1000 = (n) => { const h = Math.floor(n / 100), r = n % 100; return (h ? ONES[h] + 2 : 0) + (r ? under100(r) : 0); };

/** Số âm tiết khi đọc một số nguyên bằng tiếng Anh. Năm 1100–1999 và 2010–2099 đọc theo cặp ("sixteen sixty-six"). */
export function enNumberSyllables(digits) {
  if (digits.length > 12) return [...digits].reduce((a, c) => a + ONES[Number(c)], 0);
  let n = Number(digits);
  if (digits.length === 4 && ((n >= 1100 && n <= 1999) || (n >= 2010 && n <= 2099))) {
    const hi = Math.floor(n / 100), lo = n % 100;
    return under100(hi) + (lo === 0 ? 2 : lo < 10 ? 1 + ONES[lo] : under100(lo));
  }
  if (n === 0) return ONES[0];
  let total = 0;
  for (const [scale, syl] of SCALES) {
    if (n >= scale) { const q = Math.floor(n / scale); n %= scale; total += under1000(q) + syl; }
  }
  return total + (n ? under1000(n) : 0);
}

/** Âm tiết của một từ tiếng Anh (ước lượng ~90% đúng — đủ cho ước lượng thời lượng). */
export function enWordSyllables(tok) {
  let t = tok.toLowerCase();
  const m = t.match(/^(\d+)(?:st|nd|rd|th|s)?$/);
  if (m) return enNumberSyllables(m[1]);
  const extra = (t.match(/\d+/g) ?? []).reduce((a, d) => a + enNumberSyllables(d), 0);
  t = t.normalize('NFD').replace(/[^\x00-\x7F]/g, '');
  const nt = /[^aeiouy']n't$/.test(t) ? 1 : 0; // didn't, wasn't (+1) · don't, can't (không)
  let w = t.replace(/[^a-z]/g, '');
  if (!w) return extra;
  if (w.length <= 3) return 1 + extra;
  w = w.replace(/gue$/, 'g'); // plague, league
  w = w.replace(/que$/, 'c'); // unique, technique
  w = w.replace(/([aeiouy]l)es?$/, '$1'); // rule(s), smile, whole — e câm sau nguyên âm + l
  w = w.replace(/(?:[^laeiouycgsxzh]es|[^td]ed|[^laeiouy]e)$/, (mm) => mm[0]); // e câm: time, loved, times (boxes, places vẫn đọc)
  w = w.replace(/^y/, '');
  const hiatus = (w.match(/[^cts]ia|[^qg]ua/g) ?? []).length + (/[aeiouy][^aeiouy](?:ea|eo|io)$/.test(w) ? 1 : 0); // his-to-ri-an, ac-tu-al, i-de-a, vi-de-o (không: special, quality, flea)
  return Math.max(1, (w.match(/[aeiouy]{1,2}/g) ?? []).length + hiatus) + nt + extra;
}

// ---------------------------------------------------------------- chung ---
export function speechTokens(text, lang = 'vi') {
  const t = norm(text).replace(PAUSE_RE, ' ');
  if (lang === 'en') {
    return t.replace(/[‘’]/g, "'").replace(/[^\p{L}\p{N}'\s]|_/gu, ' ').split(/\s+/)
      .map((x) => x.replace(/^'+|'+$/g, '')).filter(Boolean);
  }
  return t.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
}

export const wordSyllables = (tok, lang = 'vi') => (lang === 'en' ? enWordSyllables(tok) : /^\d+$/.test(tok) ? Math.max(1, 2 * tok.length - 1) : 1);

export const syllableCount = (text, lang = 'vi') => speechTokens(text, lang).reduce((n, tok) => n + wordSyllables(tok, lang), 0);

/** Bộ thử khớp với bản Python (studio.mjs syllables --selftest so hai bản). */
export const SELFTEST = [
  'I broke the number one rule of time travel and accidentally gave Isaac Newton gravity.',
  "Relax, kid. I'm a professional. [pause] Okay… maybe I leaned a little too hard.",
  "Wait, didn't historians say the apple never actually hit his head? Well, now it did. Run!",
  'In 1666 the plague closed Cambridge; by 1687 the Principia was out — 2026 is 359 years later.',
  'Penicillin, the 1st antibiotic, was discovered in 1928 by Alexander Fleming in London.',
  'Beautiful machines created, wanted, needed, loved, played, apples, boxes, times, free, people.',
];
