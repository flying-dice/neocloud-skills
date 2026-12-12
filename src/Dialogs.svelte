<script>
  import { accept, app, closePrompt, editForm, formMessage, submitForm } from './skills.svelte.js';

  let dialog = $state();
  let prompt = $derived(app.prompt);
  let message = $derived(prompt?.kind === 'form' ? formMessage(prompt) : '');
  // A check speaks once something was typed; the host's refusal always does.
  let shown = $derived(prompt?.kind === 'form'
    ? prompt.failure || (prompt.touched && (prompt.value || prompt.description?.trim()) ? message : '') : '');

  // A native modal dialog keeps platform focus, Escape and modal accessibility (fleet-dialog).
  $effect(() => {
    if (prompt && !dialog.open) {
      dialog.showModal();
      dialog.querySelector('[data-initial-focus]')?.focus();
    }
    if (!prompt && dialog.open) dialog.close();
  });
</script>

<dialog id="prompt" bind:this={dialog} class="ui-sheet" class:ui-sheet--form={prompt?.kind === 'form'} aria-labelledby="prompt-title"
  oncancel={event => { event.preventDefault(); closePrompt(); }}>
  {#if prompt?.kind === 'form'}
    <form class="ui-sheet-form" novalidate onsubmit={event => { event.preventDefault(); void submitForm(); }}>
      <h2 id="prompt-title">{prompt.title}</h2>
      <div class="ui-section">
        <label class="ui-section">
          <span class="ui-section-header">{prompt.label}</span>
          <input name="value" value={prompt.value} aria-invalid={!!shown && !!prompt.value} aria-describedby="field-error" data-initial-focus
            autocomplete="off" autocapitalize="off" spellcheck="false" oninput={event => editForm('value', event.currentTarget.value)}>
        </label>
        {#if prompt.description !== null}
          <label class="ui-section">
            <span class="ui-section-header">Description</span>
            <textarea name="description" value={prompt.description} aria-invalid={message.includes('description')} aria-describedby="field-error"
              oninput={event => editForm('description', event.currentTarget.value)}></textarea>
          </label>
        {/if}
      </div>
      <p id="field-error" class="ui-section-footer ui-section-footer--error" role="alert">{shown}</p>
      <div class="ui-sheet-actions">
        <button class="ui-action-button" type="button" onclick={closePrompt}>Cancel</button>
        <button class="ui-action-button ui-action-button--prominent" type="submit" disabled={prompt.busy || !!message}>{prompt.verb}</button>
      </div>
    </form>
  {:else if prompt?.kind === 'confirm'}
    <h2 id="prompt-title">{prompt.title}</h2>
    <p class="ui-section-footer">{prompt.text}</p>
    <div class="ui-sheet-actions">
      <button class="ui-action-button" type="button" data-initial-focus onclick={closePrompt}>{prompt.cancel}</button>
      <button class="ui-action-button ui-action-button--danger" type="button" onclick={accept}>{prompt.verb}</button>
    </div>
  {/if}
</dialog>
