import { tick } from 'svelte';
import { observeWorkspaceBreakpointFocus } from 'uikit-lit/foundation';
import { checkName, checkPath, length, mainFile } from './skill.js';

const wide = matchMedia('(width >= 900px)');
const compact = matchMedia('(width < 700px)');
const linked = Number(new URLSearchParams(location.search).get('skill'));
const LIMIT = 200_000;

/**
 * The window's state. `page` is the compact stack's top (library, list or detail); wider layouts show the list
 * and reader together, and from 700 to 899 px the Library opens over them (`libraryOpen`).
 */
export const app = $state({
  skills: [], skill: null, file: null, tag: '', query: '', mode: 'Preview', error: '', loaded: false,
  page: linked ? 'detail' : 'library', libraryOpen: false, searchOpen: false,
  compact: compact.matches, wide: wide.matches, toast: '',
  /** The open dialog: a form ({ kind: 'form', … }) or a question ({ kind: 'confirm', … }). */
  prompt: null,
  /** The open editor: the file, its saved text and the draft. */
  editor: null,
});

const element = id => document.getElementById(id);
const focus = async (id, options) => { await tick(); element(id)?.focus(options); };

let generation = 0;
let pending = false;
let chooseInitial = true;
let rootScroll = 0;
let toastTimer;

export const selected = () => app.skill?.files.find(file => file.id === app.file) || mainFile(app.skill);
export const isRoot = file => file?.path === 'SKILL.md';
export const showLibrary = () => app.compact ? app.page === 'library' : app.libraryOpen && !app.wide;
export const listTitle = () => app.tag || 'All Skills';
export const readerTitle = () => {
  const file = selected();
  return !file || isRoot(file) ? (app.compact ? 'Skills' : 'Skill') : file.path;
};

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

export function toast(text) {
  app.toast = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { app.toast = ''; }, 2500);
}

function showError(failure) {
  app.error = failure.message;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- Loading (stories 001, 002, 011) ----

export async function refresh({ quiet = false, mutation = false } = {}) {
  if (pending && !mutation) return;
  if (!mutation) pending = true;
  const revision = mutation ? ++generation : generation;
  try {
    const result = await api('skills');
    if (generation !== revision) return;
    if (!same(result.skills, app.skills)) app.skills = result.skills;
    app.loaded = true;
    app.error = '';
    if (app.tag && !app.skills.some(skill => skill.tags.includes(app.tag))) app.tag = '';
    if (chooseInitial) {
      chooseInitial = false;
      // The wide reader opens the first skill (decision 007); a link opens its skill.
      if (linked || (wide.matches && app.skills.length)) {
        await openSkill(linked || app.skills[0].id);
        return;
      }
    }
    if (app.skill && !app.editor && !app.prompt) {
      if (!app.skills.some(skill => skill.id === app.skill.id)) {
        app.skill = null;
        app.file = null;
        app.page = 'list';
        app.error = 'This skill was deleted elsewhere.';
        return;
      }
      const current = await api(`skills/${app.skill.id}`);
      if (generation !== revision) return;
      if (!same(current, app.skill)) {
        app.skill = current;
        if (app.file && !current.files.some(file => file.id === app.file)) {
          app.file = null;
          app.error = 'This file was deleted elsewhere.';
        }
      }
    }
  } catch (failure) {
    if (!quiet && revision === generation) {
      if (!app.loaded) app.page = 'list';
      showError(failure);
    }
  } finally {
    if (!mutation) pending = false;
  }
}

export async function openSkill(id, moveFocus = false, file = null) {
  const request = ++generation;
  try {
    const skill = await api(`skills/${id}`);
    if (request !== generation) return;
    app.skill = skill;
    app.file = file;
    app.mode = 'Preview';
    app.page = 'detail';
    app.error = '';
    rootScroll = 0;
    await tick();
    const reader = element('skill-detail');
    if (reader) reader.scrollTop = 0;
    if (moveFocus) element('detail-heading')?.focus();
  } catch (failure) {
    if (request !== generation) return;
    if (!app.skill) app.page = 'list';
    showError(failure);
  }
}

// ---- Navigation and focus (decision 005) ----

export function chooseTag(tag) {
  ++generation;
  app.tag = tag;
  app.query = '';
  if (tag && app.skill && !app.skill.metadata.tags.includes(tag)) {
    app.skill = null;
    app.file = null;
  }
  app.libraryOpen = false;
  app.page = 'list';
  void focus('list-title');
}

export function openFile(id) {
  rootScroll = element('skill-detail')?.scrollTop ?? 0;
  app.file = id;
  app.mode = 'Preview';
  tick().then(() => {
    element('skill-detail').scrollTop = 0;
    element('detail-heading').focus();
  });
}

export function back() {
  ++generation;
  const file = selected();
  if (app.file && file && !isRoot(file)) {
    app.file = null;
    app.mode = 'Preview';
    tick().then(() => {
      element('skill-detail').scrollTop = rootScroll;
      element('detail-heading').focus();
    });
  } else {
    app.page = 'list';
    tick().then(() => {
      element('list-title')?.focus();
      document.querySelector('#skill-list [aria-current="true"]')?.focus({ preventScroll: true });
    });
  }
}

export function toggleLibrary() {
  if (compact.matches) {
    app.page = 'library';
    void focus('library-title');
    return;
  }
  app.libraryOpen = !app.libraryOpen;
  void focus(app.libraryOpen ? 'library-title' : 'library-toggle');
}

export function toggleSearch() {
  app.searchOpen = !app.searchOpen;
  if (app.searchOpen) void focus('search');
}

// ---- Dialogs (stories 004-010) ----

let promptReturn = null;

function openPrompt(prompt) {
  promptReturn = document.activeElement;
  app.prompt = prompt;
}

export function closePrompt() {
  if (!app.prompt || app.prompt.busy) return;
  app.prompt = null;
  const target = promptReturn;
  promptReturn = null;
  if (target?.isConnected && !app.editor) tick().then(() => target.focus());
}

/** A form with one named field, and optionally a description, checked as it is typed. */
function formDialog(title, label, value, verify, submit, description = false) {
  openPrompt({ kind: 'form', title, verb: title.split(' ')[0], label, value, description: description ? '' : null,
    verify, submit, touched: false, failure: '', busy: false });
}

export function formMessage(prompt) {
  const failure = prompt.verify(prompt.value.trim());
  const tooLong = prompt.description !== null && length(prompt.description.trim()) > 1000;
  return failure || (tooLong ? 'Use at most 1,000 characters for the description.' : '');
}

export function editForm(field, value) {
  app.prompt[field] = value;
  app.prompt.touched = true;
  app.prompt.failure = '';
}

export async function submitForm() {
  const prompt = app.prompt;
  if (!prompt || prompt.busy || formMessage(prompt)) return;
  prompt.busy = true;
  try {
    const after = await prompt.submit(prompt.value.trim(), prompt.description ?? undefined);
    prompt.busy = false;
    closePrompt();
    await after?.();
  } catch (failure) {
    prompt.busy = false;
    if (app.prompt !== prompt) showError(failure);
    else prompt.failure = failure.message;
  }
}

/** A question with a destructive or discarding answer. */
function confirm(title, text, verb, action, cancel = 'Cancel') {
  openPrompt({ kind: 'confirm', title, text, verb, cancel, action, busy: false });
}

export function accept() {
  const action = app.prompt?.action;
  closePrompt();
  Promise.resolve().then(action).catch(showError);
}

export function addSkill() {
  app.libraryOpen = false;
  formDialog('Add Skill', 'Name', '', checkName, async (name, description) => {
    const made = await api('skills', 'POST', { name, description });
    app.tag = app.query = '';
    return async () => {
      await openSkill(made.id, true);
      await refresh({ mutation: true });
    };
  }, true);
}

export function addFile() {
  const skill = app.skill;
  formDialog('Add File', 'Path', '', checkPath, async path => {
    const file = await api(`skills/${skill.id}/files`, 'POST', { path });
    return async () => {
      await openSkill(skill.id, false, file.id);
      if (app.file === file.id) edit();
      await refresh({ mutation: true });
    };
  });
}

export function renameSkill() {
  const skill = app.skill;
  formDialog('Rename Skill', 'Name', skill.name, checkName, async name => {
    if (name !== skill.name) await api(`skills/${skill.id}`, 'PATCH', { name });
    return async () => {
      await openSkill(skill.id, true, app.file);
      await refresh({ mutation: true });
    };
  });
}

export function renameFile() {
  const skill = app.skill;
  const file = selected();
  formDialog('Rename File', 'Path', file.path, checkPath, async path => {
    if (path !== file.path) await api(`skills/${skill.id}/files/${file.id}`, 'PATCH', { path });
    return () => openSkill(skill.id, true, file.id);
  });
}

export function removeSkill() {
  const skill = app.skill;
  confirm(`Delete “${skill.name}”?`, 'Agents given this skill earlier keep their copy.', 'Delete', async () => {
    await api(`skills/${skill.id}`, 'DELETE');
    app.skill = null;
    app.file = null;
    app.page = 'list';
    await refresh({ mutation: true });
    toast('Skill deleted');
  });
}

export function removeFile() {
  const skill = app.skill;
  const file = selected();
  confirm(`Delete “${file.path}”?`, 'Agents given this skill earlier keep their copy.', 'Delete', async () => {
    await api(`skills/${skill.id}/files/${file.id}`, 'DELETE');
    await openSkill(skill.id, true);
    await refresh({ mutation: true });
    toast('File deleted');
  });
}

export async function copy() {
  if (!navigator.clipboard?.writeText) {
    toast('Copy is unavailable in this browser.');
    return;
  }
  await navigator.clipboard.writeText(selected().text);
  toast('Copied');
}

// ---- Editing one file (decisions 003, 004, 006) ----

let editorReturn = null;

export function edit() {
  const file = selected();
  if (!file || app.editor) return;
  editorReturn = document.activeElement;
  app.editor = { skillId: app.skill.id, file: $state.snapshot(file), original: file.text, draft: file.text,
    mode: 'Write', error: '', saving: false };
}

export const dirty = () => !!app.editor && app.editor.draft !== app.editor.original;

export function editorStatus(editor) {
  const size = length(editor.draft);
  if (size > LIMIT) return 'Files can contain at most 200,000 characters.';
  const lines = editor.draft.split('\n').length;
  return `${lines} ${lines === 1 ? 'line' : 'lines'} · ${size.toLocaleString('en')} ${size === 1 ? 'character' : 'characters'}`;
}

export const canSave = editor => !editor.saving && editor.draft !== editor.original && length(editor.draft) <= LIMIT
  && !(isRoot(editor.file) && !editor.draft.trim());

function closeEditor() {
  app.editor = null;
  const target = editorReturn;
  editorReturn = null;
  if (target?.isConnected) tick().then(() => target.focus());
}

export function cancelEdit() {
  if (!app.editor || app.editor.saving) return;
  if (!dirty()) closeEditor();
  else confirm('Discard changes?', 'Your unsaved changes will be lost.', 'Discard Changes', closeEditor, 'Keep Editing');
}

export async function save() {
  const editor = app.editor;
  if (!editor || !canSave(editor)) return;
  editor.saving = true;
  try {
    await api(`skills/${editor.skillId}/files/${editor.file.id}`, 'PATCH', { text: editor.draft, revision: editor.file.revision });
    closeEditor();
    await openSkill(editor.skillId, true, isRoot(editor.file) ? null : editor.file.id);
    await refresh({ mutation: true });
    toast('Saved');
  } catch (failure) {
    editor.error = failure.message;
  } finally {
    editor.saving = false;
  }
}

// ---- Start ----

export function start() {
  const stopObserving = observeWorkspaceBreakpointFocus(element('workspace'), {
    breakpoints: [wide, compact],
    onChange() {
      app.compact = compact.matches;
      app.wide = wide.matches;
      app.libraryOpen = false;
    },
    fallback(previousFocus) {
      const toggle = element('library-toggle');
      const heading = element('library-title');
      if (compact.matches && app.page === 'library') return heading;
      const compactDetail = compact.matches && app.page === 'detail';
      if (previousFocus === toggle || element('library-pane').contains(previousFocus)) {
        if (wide.matches) return heading;
        if (!compactDetail) return toggle;
      }
      const expandedReader = !compact.matches && element('reader-pane').contains(previousFocus);
      return element(compactDetail || expandedReader ? 'detail-heading' : 'list-title');
    },
  });
  const escape = event => {
    if (event.key === 'Escape' && app.libraryOpen && !compact.matches && !app.prompt && !app.editor) toggleLibrary();
  };
  const online = () => refresh();
  const unload = event => { if (dirty()) event.preventDefault(); };
  const poll = setInterval(() => { if (!document.hidden) refresh({ quiet: true }); }, 5000);
  document.addEventListener('keydown', escape);
  window.addEventListener('online', online);
  window.addEventListener('beforeunload', unload);
  void refresh();
  return () => {
    stopObserving();
    clearInterval(poll);
    document.removeEventListener('keydown', escape);
    window.removeEventListener('online', online);
    window.removeEventListener('beforeunload', unload);
  };
}
