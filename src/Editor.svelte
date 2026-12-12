<script>
  import { isMarkdown, renderMarkdown, stripFront } from './skill.js';
  import { app, canSave, cancelEdit, editorStatus, isRoot, save } from './skills.svelte.js';

  let dialog = $state();
  let editor = $derived(app.editor);

  // The prototype's full-screen editor, a native modal dialog: Escape asks before discarding a draft.
  $effect(() => {
    if (editor && !dialog.open) {
      dialog.showModal();
      dialog.querySelector('textarea')?.focus();
    }
    if (!editor && dialog.open) dialog.close();
  });

  function write(event) {
    editor.draft = event.currentTarget.value;
    editor.error = '';
  }
</script>

<dialog id="editor" bind:this={dialog} class="ui-sheet editor" aria-labelledby="editor-title"
  oncancel={event => { event.preventDefault(); cancelEdit(); }}>
  {#if editor}
    <form class="editor-form" onsubmit={event => { event.preventDefault(); void save(); }}>
      <header class="ui-title-bar">
        <button class="ui-toolbar-back" type="button" onclick={cancelEdit}>Cancel</button>
        <h2 id="editor-title" class="ui-title-bar-title ui-title-bar-title--inline">{editor.file.path}</h2>
        <button class="ui-toolbar-back" type="submit" disabled={!canSave(editor)}>Save</button>
      </header>
      {#if isMarkdown(editor.file)}
        <ui-segmented-control class="mode" items="Write,Preview" selectedSegmentIndex={editor.mode === 'Write' ? 0 : 1}
          aria-label="Editor mode" onvalueChanged={event => { editor.mode = event.detail.selectedSegmentIndex ? 'Preview' : 'Write'; }}></ui-segmented-control>
      {/if}
      {#if editor.error}<p class="ui-section-footer ui-section-footer--error" role="alert">{editor.error}</p>{/if}
      <textarea aria-label="File text" spellcheck="false" hidden={editor.mode === 'Preview'} readonly={editor.saving}
        value={editor.draft} oninput={write}></textarea>
      {#if editor.mode === 'Preview'}
        <article class="ui-prose preview">{@html renderMarkdown(isRoot(editor.file) ? stripFront(editor.draft) : editor.draft)}</article>
      {/if}
      <footer class="ui-section-footer" aria-live="polite">{editorStatus(editor)}</footer>
    </form>
  {/if}
</dialog>
