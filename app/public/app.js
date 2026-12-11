import { observeWorkspaceBreakpointFocus } from './uikit.js';

const md = window.markdownit?.({ html: false, linkify: true, breaks: true });
const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const icon = (name, size = 20) => `<ui-image-view image="${name}" point-size="${size}" aria-hidden="true"></ui-image-view>`;
const button = (label, action, image, classes = '', text = '') =>
  `<ui-button configuration="plain" tabindex="0" class="${classes}" image="${image}" data-action="${action}" aria-label="${esc(label)}">${esc(text)}</ui-button>`;
const fold = str => String(str).toLocaleLowerCase();
const wide = matchMedia('(width >= 900px)');
const compact = matchMedia('(width < 700px)');
const linked = Number(new URLSearchParams(location.search).get('skill'));
const state = { skills: [], skill: null, file: null, tag: '', query: '', mode: 'Preview', page: linked ? 'detail' : 'library', error: '', loaded: false };
const root = $('#app');
const prompt = $('#prompt');
const editorDialog = $('#editor');
let fileEditor;
let generation = 0;
let toastTimer;
let pending = false;
let chooseInitial = true;
let rootScroll = 0;
let libraryOverlay = false;
const mainFile = () => state.skill?.files.find(file => file.path === 'SKILL.md');
const isMarkdown = file => /\.(md|markdown)$/i.test(file?.path ?? '');
const selected = () => state.skill?.files.find(file => file.id === state.file) || mainFile();
const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;
const characters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const length = text => [...characters.segment(text)].length;

async function api(path, method = 'GET', data) {
  const response = await fetch(`api/${path}`, {
    method,
    headers: data === undefined ? {} : { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (response.status === 204) return;
  const reply = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(reply.error || `Skills could not complete the request (${response.status}).`), { status: response.status });
  return reply;
}

function toast(text) {
  $('#toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 2500);
}

function showError(failure) {
  state.error = failure.message;
  render();
}

async function refresh({ quiet = false, mutation = false } = {}) {
  if (pending && !mutation) return;
  if (!mutation) pending = true;
  const revision = mutation ? ++generation : generation;
  try {
    const result = await api('skills');
    if (generation !== revision) return;
    const changed = !state.loaded || state.error || JSON.stringify(result.skills) !== JSON.stringify(state.skills);
    state.skills = result.skills;
    state.loaded = true;
    state.error = '';
    if (state.tag && !state.skills.some(skill => skill.tags.includes(state.tag))) state.tag = '';
    if (chooseInitial) {
      chooseInitial = false;
      if (linked || (wide.matches && state.skills.length)) {
        await openSkill(linked || state.skills[0].id);
        return;
      }
    }
    if (state.skill && !fileEditor && !prompt.open) {
      if (!state.skills.some(skill => skill.id === state.skill.id)) {
        state.skill = null;
        state.file = null;
        state.page = 'list';
        state.error = 'This skill was deleted elsewhere.';
        render();
        return;
      }
      const current = await api(`skills/${state.skill.id}`);
      if (generation !== revision) return;
      if (JSON.stringify(current) !== JSON.stringify(state.skill)) {
        state.skill = current;
        if (state.file && !current.files.some(file => file.id === state.file)) {
          state.file = null;
          state.error = 'This file was deleted elsewhere.';
        }
        render();
        return;
      }
    }
    if (changed || !quiet) render();
  } catch (failure) {
    if (!quiet && revision === generation) {
      if (!state.loaded) state.page = 'list';
      showError(failure);
    }
  } finally {
    if (!mutation) pending = false;
  }
}

async function openSkill(id, focus = false, file = null) {
  const request = ++generation;
  try {
    const skill = await api(`skills/${id}`);
    if (request !== generation) return;
    state.skill = skill;
    state.file = file;
    state.mode = 'Preview';
    state.page = 'detail';
    state.error = '';
    rootScroll = 0;
    render();
    $('#skill-detail').scrollTop = 0;
    if (focus) $('#detail-heading').focus();
  } catch (failure) {
    if (request !== generation) return;
    if (!state.skill) state.page = 'list';
    showError(failure);
  }
}

function libraryRow(label, symbol, tag, total) {
  const identity = tag ? `tag-${esc(tag)}` : 'all';
  return `<button type="button" class="library-row touch-row" data-action="tag" data-tag="${esc(tag)}"
    data-testid="skills-library-row-${identity}" aria-pressed="${state.tag === tag}">
    ${icon(symbol)}<span class="ellipsis" data-testid="skills-library-label-${identity}">${esc(label)}</span>
    <span class="secondary">${total}</span>${icon('caret-right', 13)}</button>`;
}

function chip(text, action = false) {
  if (action) return `<button type="button" class="chip" data-action="tag" data-tag="${esc(text)}" title="${esc(text)}">${esc(text)}</button>`;
  return `<span class="chip version">${esc(text)}</span>`;
}

function skillSymbol(skill) {
  const tags = skill.tags ?? skill.metadata.tags;
  if (tags.includes('release')) return 'seal-check';
  if (tags.includes('quality')) return 'magnifying-glass';
  return 'file-text';
}

function renderLayout() {
  const showLibrary = compact.matches ? state.page === 'library' : libraryOverlay && !wide.matches;
  root.classList.toggle('show-primary', showLibrary);
  root.classList.toggle('show-detail', state.page === 'detail');
  $('.library-toggle').setAttribute('aria-expanded', String(showLibrary));
  $('.detail-back').classList.toggle('ui-toolbar-icon--glass', compact.matches);
}

function render() {
  renderLayout();
  const tags = new Map();
  for (const skill of state.skills) for (const tag of skill.tags) tags.set(tag, (tags.get(tag) || 0) + 1);
  $('#library').innerHTML = `${libraryRow('All Skills', 'archive', '', state.skills.length)}
    ${tags.size ? `<h2>Tags</h2>${[...tags].sort(([a], [b]) => a.localeCompare(b)).map(([tag, total]) => libraryRow(tag, 'tag', tag, total)).join('')}` : ''}`;
  const query = fold(state.query.trim());
  const matches = state.skills.filter(skill => (!state.tag || skill.tags.includes(state.tag)) &&
    (!query || fold(skill.name).includes(query) || fold(skill.description).includes(query)));
  $('#list-heading').innerHTML = `<h1 class="ellipsis" tabindex="-1">${esc(state.tag || 'All Skills')}</h1><p>${count(matches.length, 'skill')}</p>`;
  $('#skill-list').innerHTML = matches.length ? matches.map(skill => `<button type="button" class="skill-row touch-row"
      data-action="skill" data-id="${skill.id}" aria-pressed="${state.skill?.id === skill.id}">
      <span class="tile ${skill.tags.length ? '' : 'neutral'}">${icon(skillSymbol(skill), 22)}</span>
      <span class="row-text"><strong class="ellipsis">${esc(skill.name)}</strong>
      ${skill.description ? `<span class="row-description">${esc(skill.description)}</span>` : ''}
      ${skill.tags.length ? `<span class="row-tags ellipsis">${esc(skill.tags.join(' · '))}</span>` : ''}
      <span class="row-meta">${skill.version ? 'v' + esc(skill.version) + ' · ' : ''}${skill.count ? count(skill.count, 'file') : 'No files'}</span></span>
    </button>`).join('') : renderEmpty();
  if (state.error && matches.length && !state.skill) {
    $('#skill-list').insertAdjacentHTML('afterbegin', `<p class="notice" role="alert">${esc(state.error)}</p>`);
  }
  renderDetail();
}

function renderEmpty() {
  if (!state.loaded) return `<div class="empty">${state.error
    ? `<h2>Skills didn’t load</h2><p role="alert">${esc(state.error)}</p><button data-action="retry">Try Again</button>`
    : '<p role="status">Loading skills…</p>'}</div>`;
  if (state.query.trim()) return `<div class="empty"><h2>No matching skills</h2><p>No skills match “${esc(state.query.trim())}”.</p></div>`;
  return '<div class="empty"><h2>No skills</h2><p>Skills are text bundles agents can read and use.</p><button data-action="add-skill">Add Skill</button></div>';
}

function tabs(active, labels, kind) {
  return `<ui-segmented-control class="mode-tabs" items="${labels.join(',')}" selected-segment-index="${labels.indexOf(active)}"
    aria-label="${kind === 'read' ? 'Reading mode' : 'Editor mode'}" data-tabs="${kind}"></ui-segmented-control>`;
}

function safeMarkdown(text) {
  if (!md) return `<p role="status">Markdown preview is unavailable. Source is available.</p>${sourceLines(text)}`;
  const target = document.createElement('template');
  target.innerHTML = md.render(text);
  for (const link of target.content.querySelectorAll('a[href]')) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  for (const table of target.content.querySelectorAll('table')) {
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    wrap.tabIndex = 0;
    wrap.setAttribute('aria-label', 'Scrollable table');
    table.replaceWith(wrap);
    wrap.append(table);
  }
  for (const code of target.content.querySelectorAll('pre')) {
    code.tabIndex = 0;
    code.setAttribute('aria-label', 'Code block');
  }
  return target.innerHTML;
}

function stripFront(text) {
  return text.replace(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '');
}

function sourceLines(text) {
  return text.split('\n').map((line, i) =>
    `<div class="source-line"><span aria-hidden="true">${i + 1}</span><span>${esc(line) || ' '}</span></div>`).join('');
}

function fileRow(file) {
  const split = Math.max(file.path.lastIndexOf('/') + 1, file.path.length - Math.min(12, Math.ceil(file.path.length / 3)));
  return `<button type="button" class="file-row touch-row" data-action="file" data-id="${file.id}" aria-label="Open ${esc(file.path)}" title="${esc(file.path)}">
    ${icon('file-text')}<span class="file-path"><span class="ellipsis">${esc(file.path.slice(0, split))}</span><span>${esc(file.path.slice(split))}</span></span>${icon('caret-right', 14)}</button>`;
}

function updateReaderHeading(file) {
  $('#detail-heading').textContent = !file || file.path === 'SKILL.md' ? (compact.matches ? 'Skills' : 'Skill') : file.path;
}

function renderDetail() {
  const skill = state.skill;
  const file = selected();
  const isRoot = file?.path === 'SKILL.md';
  updateReaderHeading(file);
  $('.detail-back').classList.toggle('file-back', Boolean(file && !isRoot));
  $('.detail-back').setAttribute('aria-label', file && !isRoot ? `Back to ${skill.name}` : 'Back');
  $('#detail-actions').innerHTML = file ? [
    button('Copy Text', 'copy', 'copy', 'wide-action'),
    button('Edit', 'edit', 'note-pencil', 'ui-toolbar-icon ui-toolbar-icon--glass edit-action'),
    button('Skill actions', 'more', 'dots-three-circle', 'more-action'),
  ].join('') : '';
  if (!file) {
    $('#skill-detail').innerHTML = `<div class="empty"><h2>Select a Skill</h2>
      <p>${state.error ? esc(state.error) : 'Open a skill to read its instructions and files.'}</p></div>`;
    return;
  }
  const info = skill.metadata;
  const properties = info.is_front_matter
    ? `${info.description ? `<p>${esc(info.description)}</p>` : ''}`
      + `${info.version || info.tags.length ? `<div class="chips">${info.version ? chip('v' + info.version) : ''}${info.tags.map(tag => chip(tag, true)).join('')}</div>` : ''}`
      + Object.entries(info.fields).filter(([key]) => !['name', 'description', 'version', 'tags'].includes(key))
        .map(([key, value]) => `<p><strong>${esc(key)}</strong> ${esc(typeof value === 'string' ? value : JSON.stringify(value))}</p>`).join('')
    : '<p class="secondary">There is no front matter. Put a description inside a YAML block at the top of SKILL.md.</p>';
  const fileRows = skill.files.filter(item => item.path !== 'SKILL.md').map(fileRow).join('');
  $('#skill-detail').innerHTML = `<div class="paper">
    <header class="skill-title"><span class="tile">${icon(isRoot ? skillSymbol(skill) : 'file-text', 28)}</span>
      <div><h1 class="ellipsis" title="${esc(isRoot ? skill.name : file.path)}">${esc(isRoot ? skill.name : file.path)}</h1>
      <p class="secondary ellipsis">${esc(isRoot ? file.path : skill.name)}</p></div></header>
    ${state.error ? `<p class="notice" role="alert">${esc(state.error)}</p>` : ''}
    ${isRoot ? `<section><h2>Properties</h2><div class="card properties">${skill.name.length > 24
      ? `<p><strong>Name</strong> ${esc(skill.name)}</p>` : ''}${properties}</div></section>
      <section><header class="files-heading"><h2>Files</h2>${button('Add File', 'add-file', 'plus', 'add-file')}</header>
        <div class="card files">${fileRows || '<p class="secondary">No files</p>'}</div></section>` : ''}
    ${isMarkdown(file) ? tabs(state.mode, ['Preview', 'Source'], 'read') : ''}
    <article class="reading">${isMarkdown(file) && state.mode === 'Preview' ?
      safeMarkdown(isRoot ? info.markdown : file.text) : sourceLines(file.text)}</article>
  </div>`;
  bindTabs($('#skill-detail'), index => {
    state.mode = ['Preview', 'Source'][index];
    const article = $('#skill-detail article');
    article.innerHTML = state.mode === 'Preview' ? safeMarkdown(isRoot ? info.markdown : file.text) : sourceLines(file.text);
  });
}

function bindTabs(container, change) {
  const segment = container.querySelector('ui-segmented-control');
  if (!segment) return;
  segment.addEventListener('valueChanged', event => change(event.detail.selectedSegmentIndex));
  segment.updateComplete.then(() => {
    const controls = [...segment.shadowRoot.querySelectorAll('[role="tab"]')];
    for (const [index, control] of controls.entries()) {
      control.addEventListener('click', event => { if (event.detail === 0) segment.select(index); });
      control.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        const next = (index + (event.key === 'ArrowLeft' ? -1 : 1) + controls.length) % controls.length;
        segment.select(next);
        controls[next].focus();
      });
    }
  });
}

function promptUser(markup) {
  const focused = document.activeElement;
  prompt.innerHTML = markup;
  prompt.showModal();
  prompt.addEventListener('close', () => {
    if (focused?.isConnected && !editorDialog.open) focused.focus();
  }, { once: true });
}

function formDialog(title, name, value, verify, submit, description = false) {
  const verb = title.split(' ')[0];
  promptUser(`<form novalidate>
    <header class="toolbar"><h2 id="prompt-title">${title}</h2></header>
    <div class="fields">
      <label>${name}<input aria-label="${name}" name="value" value="${esc(value)}" aria-describedby="field-error" autofocus></label>
      ${description ? '<label>Description<textarea aria-label="Description" name="description" aria-describedby="field-error"></textarea></label>' : ''}
      <p id="field-error" class="notice" role="alert"></p>
    </div>
    <footer><button type="button" data-action="close-prompt">Cancel</button><button type="submit">${verb}</button></footer>
  </form>`);
  const form = prompt.querySelector('form');
  const input = form.elements.value;
  const details = form.elements.description;
  const save = form.querySelector('[type="submit"]');
  const notice = form.querySelector('[role="alert"]');
  let saving = false;
  let touched = false;
  const update = () => {
    const failure = verify(input.value.trim());
    const tooLong = details && length(details.value.trim()) > 1000;
    const message = failure || (tooLong ? 'Use at most 1,000 characters for the description.' : '');
    notice.textContent = touched && (input.value || tooLong) ? message : '';
    input.setAttribute('aria-invalid', String(Boolean(touched && input.value && failure)));
    if (details) details.setAttribute('aria-invalid', String(Boolean(tooLong)));
    save.disabled = Boolean(saving || message);
  };
  form.addEventListener('input', () => { touched = true; update(); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (save.disabled) return;
    saving = true;
    prompt.dataset.busy = 'true';
    update();
    try {
      const after = await submit(input.value.trim(), details?.value);
      prompt.close();
      await after?.();
    } catch (failure) {
      if (!prompt.open) showError(failure);
      else {
        input.setAttribute('aria-invalid', 'true');
        notice.textContent = failure.message;
      }
    } finally {
      delete prompt.dataset.busy;
      saving = false;
      save.disabled = false;
    }
  });
  update();
}

function checkName(name) {
  return /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(name) ? '' :
    'Start with a letter or digit and use at most 64 letters, digits, dots, underscores or hyphens, like release-check.';
}

function checkPath(path) {
  return !path || length(path) > 500 || /[\\:\p{Cc}]/u.test(path) || fold(path) === 'skill.md' ||
    path.split('/').some(part => ['', '.', '..'].includes(part))
    ? 'Use a relative path other than SKILL.md without . or .. segments, like guides/checks.md.' : '';
}

function confirm(title, text, verb, action, cancel = 'Cancel') {
  promptUser(`<form method="dialog"><header class="toolbar"><h2 id="prompt-title">${esc(title)}</h2></header>
    <div class="fields"><p>${esc(text)}</p></div><footer>
    <button value="cancel" autofocus>${cancel}</button><button value="accept" class="danger">${verb}</button>
    </footer></form>`);
  prompt.returnValue = 'cancel';
  prompt.addEventListener('close', () => {
    if (prompt.returnValue === 'accept') Promise.resolve().then(action).catch(showError);
  }, { once: true });
}

function addSkill() {
  formDialog('Add Skill', 'Name', '', checkName, async (name, description) => {
    const made = await api('skills', 'POST', { name, description });
    state.tag = state.query = $('#search').text = '';
    return async () => {
      await openSkill(made.id, true);
      await refresh({ mutation: true });
    };
  }, true);
}

function addFile() {
  const skill = state.skill;
  formDialog('Add File', 'Path', '', checkPath, async path => {
    const file = await api(`skills/${skill.id}/files`, 'POST', { path });
    return async () => {
      await openSkill(skill.id, false, file.id);
      if (state.file === file.id) editor();
      await refresh({ mutation: true });
    };
  });
}

function renameSkill() {
  const skill = state.skill;
  formDialog('Rename Skill', 'Name', skill.name, checkName, async name => {
    if (name !== skill.name) await api(`skills/${skill.id}`, 'PATCH', { name });
    return async () => {
      await openSkill(skill.id, true, state.file);
      await refresh({ mutation: true });
    };
  });
}

function renameFile() {
  const skill = state.skill;
  const file = selected();
  formDialog('Rename File', 'Path', file.path, checkPath, async path => {
    if (path !== file.path) await api(`skills/${skill.id}/files/${file.id}`, 'PATCH', { path });
    return () => openSkill(skill.id, true, file.id);
  });
}

function removeSkill() {
  const skill = state.skill;
  confirm(`Delete “${skill.name}”?`, 'Agents given this skill earlier keep their copy.', 'Delete', async () => {
    await api(`skills/${skill.id}`, 'DELETE');
    state.skill = null;
    state.file = null;
    state.page = 'list';
    await refresh({ mutation: true });
    toast('Skill deleted');
  });
}

function removeFile() {
  const skill = state.skill;
  const file = selected();
  confirm(`Delete “${file.path}”?`, 'Agents given this skill earlier keep their copy.', 'Delete', async () => {
    await api(`skills/${skill.id}/files/${file.id}`, 'DELETE');
    await openSkill(skill.id, true);
    await refresh({ mutation: true });
    toast('File deleted');
  });
}

async function copy() {
  if (!navigator.clipboard?.writeText) {
    toast('Copy is unavailable in this browser.');
    return;
  }
  await navigator.clipboard.writeText(selected().text);
  toast('Copied');
}

function more() {
  const file = selected();
  const menuItems = [
    ['Edit', 'edit'],
    ['Copy Text', 'copy'],
    ['Add File', 'add-file'],
    ['Rename Skill', 'rename-skill'],
    ...(file.path === 'SKILL.md' ? [] : [['Rename File', 'rename-file'], ['Delete File', 'delete-file']]),
    ['Delete Skill', 'delete-skill'],
  ];
  promptUser(`<header class="toolbar"><h2 id="prompt-title">Skill actions</h2></header>
    <div class="menu">${menuItems.map(([name, action]) => `<button type="button" data-menu="${action}"
      class="${action.startsWith('delete') ? 'danger' : ''}">${name}</button>`).join('')}</div>
    <footer><button type="button" data-action="close-prompt">Cancel</button></footer>`);
}

function editor() {
  const skill = state.skill;
  const file = selected();
  if (!file || fileEditor) return;

  editorDialog.innerHTML = `<form>
    <header class="toolbar"><button type="button" class="cancel-editor">Cancel</button><h2 id="editor-title" class="ellipsis">${esc(file.path)}</h2><button type="submit" class="save-editor">Save</button></header>
    <div class="editor-body">
      ${isMarkdown(file) ? tabs('Write', ['Write', 'Preview'], 'editor') : ''}
      <p class="notice" role="alert" hidden></p>
      <textarea aria-label="File text" spellcheck="false"></textarea>
      <article class="reading editor-preview" hidden></article>
      <footer class="secondary editor-count" aria-live="polite"></footer>
    </div>
  </form>`;
  const form = editorDialog.querySelector('form');
  const input = form.querySelector('textarea');
  input.value = file.text;
  const original = input.value;
  const save = form.querySelector('.save-editor');
  const notice = form.querySelector('[role="alert"]');
  const dirty = () => input.value !== original;
  let saving = false;
  let focusPath = document.activeElement;
  fileEditor = { dirty, cancel };
  function update() {
    const size = length(input.value);
    save.disabled = saving || !dirty() || size > 200000 || (file.path === 'SKILL.md' && !input.value.trim());
    form.querySelector('.editor-count').textContent = size > 200000 ? 'Files can contain at most 200,000 characters.' :
      `${count(input.value.split('\n').length, 'line')} · ${count(size, 'character')}`;
  }
  function cancel() {
    if (saving) return;
    if (!dirty()) editorDialog.close();
    else confirm('Discard changes?', 'Your unsaved changes will be lost.', 'Discard Changes', () => editorDialog.close(), 'Keep Editing');
  }
  form.querySelector('.cancel-editor').onclick = cancel;
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    saving = true;
    update();
    const draft = input.value;
    input.readOnly = true;
    try {
      await api(`skills/${skill.id}/files/${file.id}`, 'PATCH', { text: draft, revision: file.revision });
      editorDialog.close();
      await openSkill(skill.id, true, file.path === 'SKILL.md' ? null : file.id);
      await refresh({ mutation: true });
      toast('Saved');
    } catch (failure) {
      notice.hidden = false;
      notice.textContent = failure.message;
    } finally {
      saving = false;
      input.readOnly = false;
      update();
    }
  };
  input.addEventListener('input', () => { notice.hidden = true; notice.textContent = ''; update(); });
  bindTabs(form, index => {
    const preview = form.querySelector('.editor-preview');
    preview.innerHTML = index === 1 ? safeMarkdown(file.path === 'SKILL.md' ? stripFront(input.value) : input.value) : '';
    preview.hidden = index !== 1;
    input.hidden = index === 1;
  });
  editorDialog.addEventListener('close', () => {
    fileEditor = null;
    if (focusPath?.isConnected) focusPath.focus();
  }, { once: true });
  update();
  editorDialog.showModal();
  input.focus();
}

function navigate(page, heading) {
  state.page = page;
  renderLayout();
  heading?.focus();
}

function back() {
  ++generation;
  if (state.file && selected()?.path !== 'SKILL.md') {
    state.file = null;
    state.mode = 'Preview';
    renderDetail();
    $('#skill-detail').scrollTop = rootScroll;
    $('#detail-heading').focus();
  } else {
    navigate('list', $('#list-heading h1'));
    $('#skill-list [aria-pressed="true"]')?.focus({ preventScroll: true });
  }
}

function toggleLibrary() {
  if (compact.matches) {
    navigate('library', $('.library h1'));
    return;
  }
  libraryOverlay = !libraryOverlay;
  renderLayout();
  (libraryOverlay ? $('.library h1') : $('.library-toggle')).focus();
}

const actions = {
  'add-skill': addSkill,
  'add-file': addFile,
  'rename-skill': renameSkill,
  'rename-file': renameFile,
  'delete-skill': removeSkill,
  'delete-file': removeFile,
  copy, more, edit: editor, back,
  retry: refresh,
  library: toggleLibrary,
  'close-prompt': () => { if (!prompt.dataset.busy) prompt.close(); },
  search(control) {
    const box = $('#search-box');
    box.hidden = !box.hidden;
    control.setAttribute('aria-expanded', String(!box.hidden));
    if (!box.hidden) $('#search').focus();
  },
  skill: control => openSkill(Number(control.dataset.id), true),
  file(control) {
    rootScroll = $('#skill-detail').scrollTop;
    state.file = Number(control.dataset.id);
    state.mode = 'Preview';
    renderDetail();
    $('#skill-detail').scrollTop = 0;
    $('#detail-heading').focus();
  },
  tag(control) {
    ++generation;
    state.tag = control.dataset.tag;
    state.query = $('#search').text = '';
    if (state.tag && state.skill && !state.skill.metadata.tags.includes(state.tag)) {
      state.skill = null;
      state.file = null;
    }
    libraryOverlay = false;
    state.page = 'list';
    render();
    $('#list-heading h1').focus();
  },
};

async function runAction(action, control) {
  try {
    await actions[action]?.(control);
  } catch (failure) {
    showError(failure);
  }
}

document.addEventListener('click', event => {
  const menuItem = event.target.closest('[data-menu]');
  if (menuItem) {
    const action = menuItem.dataset.menu;
    prompt.addEventListener('close', () => runAction(action), { once: true });
    prompt.close();
    return;
  }
  const control = event.target.closest('[data-action]');
  if (control && (!control.matches('ui-button') || event.detail === 0)) runAction(control.dataset.action, control);
});
document.addEventListener('primaryActionTriggered', event => {
  const control = event.target.closest('ui-button[data-action]');
  if (control) runAction(control.dataset.action, control);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && libraryOverlay && !compact.matches && !prompt.open && !editorDialog.open) {
    toggleLibrary();
  }
});
prompt.addEventListener('cancel', event => { if (prompt.dataset.busy) event.preventDefault(); });
editorDialog.addEventListener('cancel', event => {
  event.preventDefault();
  fileEditor?.cancel();
});
$('#search').addEventListener('editingChanged', event => { state.query = event.detail.text; render(); });
function resetOverlay() {
  libraryOverlay = false;
  renderLayout();
  updateReaderHeading(selected());
}
observeWorkspaceBreakpointFocus(root, {
  breakpoints: [wide, compact],
  onChange: resetOverlay,
  fallback(previousFocus) {
    const toggle = $('.library-toggle');
    const heading = $('.library h1');
    if (compact.matches && state.page === 'library') return heading;
    const compactDetail = compact.matches && state.page === 'detail';
    if (previousFocus === toggle || $('.library').contains(previousFocus)) {
      if (wide.matches) return heading;
      if (!compactDetail) return toggle;
    }
    const expandedReader = !compact.matches && $('.skill-detail').contains(previousFocus);
    return compactDetail || expandedReader ? $('#detail-heading') : $('#list-heading h1');
  },
});
window.addEventListener('online', () => refresh());
window.addEventListener('beforeunload', event => { if (fileEditor?.dirty()) event.preventDefault(); });
setInterval(() => { if (!document.hidden) refresh({ quiet: true }); }, 5000);
for (const control of root.querySelectorAll('ui-button[data-action]')) control.tabIndex = 0;
render();
refresh();
