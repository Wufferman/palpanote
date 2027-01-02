// @ts-check
/**
 * Validates /brand/brand.json and the optional files next to it. The rules
 * mirror brand.schema.json; tests check that both agree on the examples.
 * Anything unknown is an error, so a brand cannot switch off privacy notices
 * or safety warnings: there is simply no setting for that.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const HEX = /^#[0-9A-Fa-f]{6}$/;
const LOGO_FILE = /^logo\.(svg|png|jpe?g)$/;
const MAX_LOGO_BYTES = 512 * 1024;
const MAX_ICON_BYTES = 1024 * 1024;
const MAX_SVG_BYTES = 256 * 1024;
/** The languages of the user interface (src/i18n). */
export const LANGUAGES = ['en', 'da', 'sv', 'nb', 'de'];
/** Mirrors FOOT_ZONE_CHARTS in src/bodychart/footZones.ts. */
export const FOOT_ZONE_CHARTS = ['standard', 'danish'];
/** The clinic's own checklist questions. */
export const QUESTION_LIMITS = { count: 20, length: 120 };

/** Mirrors QUICK_TEXT_FIELDS in src/brand/types.ts. */
export const QUICK_TEXT_FIELDS = ['reasonForVisit', 'indication', 'informationGiven', 'treatmentNotes', 'clientResponse', 'plan'];
export const QUICK_TEXT_LIMITS = { perField: 30, length: 200 };
const PATH_DATA = /^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+-]+$/;

/** @typedef {{ path: string, message: string }} Problem */

/**
 * @param {unknown} value
 * @param {string} path
 * @param {Problem[]} errors
 * @param {number} max
 * @param {{ required?: boolean, pattern?: RegExp, url?: boolean, email?: boolean, hint?: string }} [opts]
 */
function str(value, path, errors, max, opts = {}) {
  if (value === undefined && !opts.required) return '';
  if (typeof value !== 'string') {
    errors.push({ path, message: 'must be a string' });
    return '';
  }
  if (opts.required && !value.trim()) errors.push({ path, message: 'must not be empty' });
  if (value.length > max) errors.push({ path, message: `must be at most ${max} characters` });
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)) errors.push({ path, message: 'must not contain control characters' });
  if (opts.pattern && value && !opts.pattern.test(value)) errors.push({ path, message: opts.hint ?? 'has an invalid format' });
  if (opts.url && value && !/^https:\/\/[^\s<>"']+$/.test(value)) errors.push({ path, message: 'must be an https:// URL' });
  if (opts.email && value && !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(value)) errors.push({ path, message: 'must be an e-mail address' });
  return value;
}

/**
 * @param {unknown} value
 * @param {string} path
 * @param {string[]} allowed
 * @param {Problem[]} errors
 * @param {string[]} [required]
 * @returns {Record<string, unknown>}
 */
function obj(value, path, allowed, errors, required = []) {
  if (value === undefined && required.length === 0) return {};
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    errors.push({ path, message: 'must be an object' });
    return {};
  }
  for (const key of Object.keys(value)) if (!allowed.includes(key)) errors.push({ path: `${path}.${key}`, message: 'is not a known setting' });
  for (const key of required) if (!(key in value)) errors.push({ path: `${path}.${key}`, message: 'is required' });
  return /** @type {Record<string, unknown>} */ (value);
}

/** @param {string} hex */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * /** @type {number} */ (r) + 0.7152 * /** @type {number} */ (g) + 0.0722 * /** @type {number} */ (b);
}

/** WCAG 2.x contrast ratio between two #RRGGBB colours. */
export function contrastRatio(/** @type {string} */ a, /** @type {string} */ b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (/** @type {number} */ (l1) + 0.05) / (/** @type {number} */ (l2) + 0.05);
}

const CONTRAST_RULES = /** @type {const} */ ([
  ['text', 'background', 4.5, 'body text on the page background'],
  ['text', 'surface', 4.5, 'body text on cards'],
  ['onPrimary', 'primary', 4.5, 'button text on primary buttons'],
  ['primary', 'surface', 4.5, 'headings and links on cards'],
  ['accent', 'surface', 3, 'accent lines on cards'],
]);

/**
 * Extracts path data from a body SVG. <path class="detail" d="..."> become
 * detail lines; other paths are outlines. Nothing else of the SVG is used.
 * @param {string} svg
 * @param {string} path
 * @param {Problem[]} errors
 */
export function parseBodySvg(svg, path, errors) {
  /** @type {{ outline: string[], details: string[] }} */
  const art = { outline: [], details: [] };
  if (/<script|on[a-z]+\s*=|javascript:|<foreignObject|xlink:href|href\s*=/i.test(svg)) {
    errors.push({ path, message: 'must not contain scripts, event handlers or links' });
    return art;
  }
  if (!/viewBox\s*=\s*["']\s*0[\s,]+0[\s,]+200[\s,]+440\s*["']/.test(svg)) {
    errors.push({ path, message: 'must use viewBox="0 0 200 440"' });
  }
  for (const tag of svg.matchAll(/<path\b([^>]*)>/g)) {
    const attrs = tag[1] ?? '';
    const d = /\sd\s*=\s*"([^"]*)"/.exec(attrs)?.[1] ?? /\sd\s*=\s*'([^']*)'/.exec(attrs)?.[1];
    if (!d) continue;
    if (!PATH_DATA.test(d) || d.length > 20000) {
      errors.push({ path, message: 'contains path data with unsupported characters' });
      continue;
    }
    const isDetail = /\sclass\s*=\s*["'][^"']*\bdetail\b/.test(attrs);
    (isDetail ? art.details : art.outline).push(d.replace(/\s+/g, ' ').trim());
  }
  if (art.outline.length === 0) errors.push({ path, message: 'must contain at least one outline <path>' });
  return art;
}

/**
 * @param {string} brandDir
 * @returns {{ errors: Problem[], warnings: string[], config: any, files: { logo: { name: string, bytes: Buffer } | null, icon192: Buffer | null, icon512: Buffer | null, body: { front: { outline: string[], details: string[] }, back: { outline: string[], details: string[] } } | null } }}
 */
export function loadBrandDir(brandDir) {
  /** @type {Problem[]} */
  const errors = [];
  /** @type {string[]} */
  const warnings = [];
  const files = { logo: /** @type {{ name: string, bytes: Buffer } | null} */ (null), icon192: /** @type {Buffer | null} */ (null), icon512: /** @type {Buffer | null} */ (null), body: /** @type {any} */ (null) };
  const jsonPath = join(brandDir, 'brand.json');
  if (!existsSync(jsonPath)) {
    errors.push({ path: 'brand.json', message: `not found in ${brandDir}` });
    return { errors, warnings, config: null, files };
  }
  /** @type {unknown} */
  let raw;
  try {
    raw = JSON.parse(readFileSync(jsonPath, 'utf8'));
  } catch (e) {
    errors.push({ path: 'brand.json', message: `is not valid JSON (${e instanceof Error ? e.message : 'parse error'})` });
    return { errors, warnings, config: null, files };
  }

  const top = obj(raw, '$', ['$schema', 'appName', 'shortName', 'clinicName', 'contact', 'colors', 'logo', 'defaultLanguage', 'pdf', 'privacyPolicyUrl', 'support', 'footZoneChart', 'quickTexts', 'checklistQuestions'], errors, ['appName', 'colors']);
  const quick = obj(top.quickTexts, '$.quickTexts', QUICK_TEXT_FIELDS, errors);
  /** @type {Record<string, string[]>} */
  const quickTexts = {};
  for (const field of QUICK_TEXT_FIELDS) {
    const list = quick[field];
    if (list === undefined) continue;
    const path = `$.quickTexts.${field}`;
    if (!Array.isArray(list)) {
      errors.push({ path, message: 'must be a list of texts' });
      continue;
    }
    if (list.length > QUICK_TEXT_LIMITS.perField) errors.push({ path, message: `must have at most ${QUICK_TEXT_LIMITS.perField} texts` });
    quickTexts[field] = list.map((item, i) => str(item, `${path}[${i}]`, errors, QUICK_TEXT_LIMITS.length, { required: true }));
  }
  /** @type {string[]} */
  let checklistQuestions = [];
  if (Array.isArray(top.checklistQuestions)) {
    checklistQuestions = top.checklistQuestions.map((item, i) => str(item, `$.checklistQuestions[${i}]`, errors, QUESTION_LIMITS.length, { required: true }));
    if (checklistQuestions.length > QUESTION_LIMITS.count) errors.push({ path: '$.checklistQuestions', message: `must have at most ${QUESTION_LIMITS.count} questions` });
    if (new Set(checklistQuestions).size !== checklistQuestions.length) errors.push({ path: '$.checklistQuestions', message: 'must not have the same question twice' });
  } else if (top.checklistQuestions !== undefined) errors.push({ path: '$.checklistQuestions', message: 'must be a list of questions' });
  const contact = obj(top.contact, '$.contact', ['address', 'phone', 'email', 'website'], errors);
  const colors = obj(top.colors, '$.colors', ['primary', 'onPrimary', 'accent', 'background', 'surface', 'text'], errors, ['primary', 'onPrimary', 'accent', 'background', 'surface', 'text']);
  const pdf = obj(top.pdf, '$.pdf', ['header', 'footer'], errors);
  const support = obj(top.support, '$.support', ['email', 'url'], errors);

  const config = {
    appName: str(top.appName, '$.appName', errors, 40, { required: true }),
    shortName: str(top.shortName, '$.shortName', errors, 15),
    clinicName: str(top.clinicName, '$.clinicName', errors, 80),
    contact: {
      address: str(contact.address, '$.contact.address', errors, 160),
      phone: str(contact.phone, '$.contact.phone', errors, 40, { pattern: /^[0-9+()./ ]*$/ }),
      email: str(contact.email, '$.contact.email', errors, 120, { email: true }),
      website: str(contact.website, '$.contact.website', errors, 200, { url: true }),
    },
    colors: Object.fromEntries(
      ['primary', 'onPrimary', 'accent', 'background', 'surface', 'text'].map((k) => [k, str(colors[k], `$.colors.${k}`, errors, 7, { required: true, pattern: HEX, hint: 'must be a colour like #1F4E6B' }).toUpperCase()]),
    ),
    logo: str(top.logo, '$.logo', errors, 20, { pattern: LOGO_FILE, hint: 'must be logo.svg, logo.png or logo.jpg' }),
    defaultLanguage: top.defaultLanguage === undefined ? 'da' : top.defaultLanguage,
    pdf: { header: str(pdf.header, '$.pdf.header', errors, 120), footer: str(pdf.footer, '$.pdf.footer', errors, 200) },
    privacyPolicyUrl: str(top.privacyPolicyUrl, '$.privacyPolicyUrl', errors, 300, { url: true }),
    support: { email: str(support.email, '$.support.email', errors, 120, { email: true }), url: str(support.url, '$.support.url', errors, 300, { url: true }) },
    footZoneChart: top.footZoneChart === undefined ? 'standard' : top.footZoneChart,
    quickTexts,
    checklistQuestions,
  };
  if (typeof config.footZoneChart !== 'string' || !FOOT_ZONE_CHARTS.includes(config.footZoneChart)) errors.push({ path: '$.footZoneChart', message: `must be one of: ${FOOT_ZONE_CHARTS.join(', ')}` });
  if (typeof config.defaultLanguage !== 'string' || !LANGUAGES.includes(config.defaultLanguage)) errors.push({ path: '$.defaultLanguage', message: `must be one of: ${LANGUAGES.join(', ')}` });

  if (errors.length === 0) {
    for (const [fg, bg, min, what] of CONTRAST_RULES) {
      const ratio = contrastRatio(String(config.colors[fg]), String(config.colors[bg]));
      if (ratio < min) warnings.push(`Low contrast for ${what}: colors.${fg} on colors.${bg} is ${ratio.toFixed(2)}:1, WCAG AA needs ${min}:1.`);
    }
  }

  if (config.logo) {
    const p = join(brandDir, config.logo);
    if (!existsSync(p)) errors.push({ path: '$.logo', message: `file ${config.logo} not found` });
    else if (statSync(p).size > MAX_LOGO_BYTES) errors.push({ path: '$.logo', message: `file is larger than ${MAX_LOGO_BYTES} bytes` });
    else {
      const bytes = readFileSync(p);
      const ext = config.logo.split('.').pop() ?? '';
      const okMagic =
        ext === 'png' ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) : ext === 'svg' ? /<svg[\s>]/.test(bytes.toString('utf8', 0, 2048)) : bytes[0] === 0xff && bytes[1] === 0xd8;
      if (!okMagic) errors.push({ path: '$.logo', message: 'file content does not match its extension' });
      else if (ext === 'svg' && /<script|on[a-z]+\s*=|javascript:|<foreignObject/i.test(bytes.toString('utf8'))) errors.push({ path: '$.logo', message: 'SVG logo must not contain scripts or event handlers' });
      else files.logo = { name: config.logo, bytes };
    }
  }
  for (const size of /** @type {const} */ ([192, 512])) {
    const p = join(brandDir, `icon-${size}.png`);
    if (!existsSync(p)) continue;
    const bytes = readFileSync(p);
    if (bytes.length > MAX_ICON_BYTES || !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
      errors.push({ path: `icon-${size}.png`, message: 'must be a PNG file under 1 MB' });
      continue;
    }
    const w = bytes.readUInt32BE(16);
    const h = bytes.readUInt32BE(20);
    if (w !== size || h !== size) errors.push({ path: `icon-${size}.png`, message: `must be ${size}x${size} pixels (found ${w}x${h})` });
    else files[size === 192 ? 'icon192' : 'icon512'] = bytes;
  }
  const front = join(brandDir, 'body-front.svg');
  const back = join(brandDir, 'body-back.svg');
  if (existsSync(front) !== existsSync(back)) errors.push({ path: 'body-front.svg', message: 'body-front.svg and body-back.svg must be provided together' });
  else if (existsSync(front)) {
    const read = (/** @type {string} */ p, /** @type {string} */ name) => {
      if (statSync(p).size > MAX_SVG_BYTES) {
        errors.push({ path: name, message: 'is too large' });
        return { outline: [], details: [] };
      }
      return parseBodySvg(readFileSync(p, 'utf8'), name, errors);
    };
    files.body = { front: read(front, 'body-front.svg'), back: read(back, 'body-back.svg') };
  }
  return { errors, warnings, config, files };
}

/** @param {Problem[]} errors */
export function formatErrors(errors) {
  return errors.map((e) => `  - ${e.path}: ${e.message}`).join('\n');
}
