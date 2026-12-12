import MarkdownIt from 'markdown-it';

/** Pure mapping from the Skills API's records to what the window shows. */

const md = new MarkdownIt({ html: false, linkify: true, breaks: true });
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export const fold = text => String(text).toLocaleLowerCase();
export const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;
export const length = text => [...graphemes.segment(text)].length;
export const isMarkdown = file => /\.(md|markdown)$/i.test(file?.path ?? '');
export const mainFile = skill => skill?.files.find(file => file.path === 'SKILL.md');

/** The card's tile glyph: a seal for a release skill, a magnifier for a quality one, otherwise a page. */
export function skillSymbol(skill) {
  const tags = skill.tags ?? skill.metadata?.tags ?? [];
  if (tags.includes('release')) return 'checkmark.seal';
  if (tags.includes('quality')) return 'doc.text.magnifyingglass';
  return 'doc.text';
}

/** Tags in use with their skill counts, by name. */
export function tagCounts(skills) {
  const tags = new Map();
  for (const skill of skills) for (const tag of skill.tags) tags.set(tag, (tags.get(tag) || 0) + 1);
  return [...tags].sort(([a], [b]) => a.localeCompare(b));
}

export function matches(skill, tag, query) {
  const text = fold(query.trim());
  return (!tag || skill.tags.includes(tag)) && (!text || fold(skill.name).includes(text) || fold(skill.description).includes(text));
}

/** The meta line under a skill: its version and how many files it has besides SKILL.md. */
export const meta = skill => (skill.version ? 'v' + skill.version + ' · ' : '') + (skill.count ? count(skill.count, 'file') : 'No files');

/** Front-matter fields other than those shown as the description, version and tags. */
export const otherFields = info => Object.entries(info.fields)
  .filter(([key]) => !['name', 'description', 'version', 'tags'].includes(key))
  .map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]);

/** A path cut in the middle: the head may shrink with an ellipsis, the file name stays (decision 009). */
export function splitPath(path) {
  const split = Math.max(path.lastIndexOf('/') + 1, path.length - Math.min(12, Math.ceil(path.length / 3)));
  return [path.slice(0, split), path.slice(split)];
}

export const stripFront = text => text.replace(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '');

/** Markdown as safe HTML: raw HTML stays text, links open elsewhere, code and tables scroll by keyboard too. */
export function renderMarkdown(text) {
  const target = document.createElement('template');
  target.innerHTML = md.render(text);
  for (const link of target.content.querySelectorAll('a[href]')) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  for (const [selector, label] of [['pre', 'Code block'], ['table', 'Scrollable table']]) {
    for (const block of target.content.querySelectorAll(selector)) {
      block.tabIndex = 0;
      block.setAttribute('aria-label', label);
    }
  }
  return target.innerHTML;
}

export function checkName(name) {
  return /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(name) ? '' :
    'Start with a letter or digit and use at most 64 letters, digits, dots, underscores or hyphens, like release-check.';
}

export function checkPath(path) {
  return !path || length(path) > 500 || /[\\:\p{Cc}]/u.test(path) || fold(path) === 'skill.md' ||
    path.split('/').some(part => ['', '.', '..'].includes(part))
    ? 'Use a relative path other than SKILL.md without . or .. segments, like guides/checks.md.' : '';
}
