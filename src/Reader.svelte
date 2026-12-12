<script>
  import { UIMenu, UIMenuAction } from '../node_modules/uikit-lit/dist/foundation/menu.js';
  import { isMarkdown, otherFields, renderMarkdown, skillSymbol } from './skill.js';
  import { addFile, app, back, chooseTag, copy, edit, isRoot, openFile, readerTitle, removeFile, removeSkill, renameFile,
    renameSkill, selected } from './skills.svelte.js';

  let skill = $derived(app.skill);
  let file = $derived(selected());
  let root = $derived(isRoot(file));
  let info = $derived(skill?.metadata);
  let markdown = $derived(isMarkdown(file));
  let preview = $derived(markdown && app.mode === 'Preview');
  let files = $derived(skill ? skill.files.filter(item => !isRoot(item)) : []);
  let fields = $derived(info?.is_front_matter ? otherFields(info) : []);
  let lines = $derived(file && !preview ? file.text.split('\n') : []);

  const action = (title, image, handler, destructive = false) =>
    new UIMenuAction({ title, image, handler, attributes: destructive ? ['destructive'] : [] });
  let menu = $derived(file ? new UIMenu({ children: [
    action('Edit', 'square.and.pencil', edit),
    action('Copy Text', 'doc.on.doc', copy),
    action('Add File', 'doc.badge.plus', addFile),
    action('Rename Skill', 'pencil', renameSkill),
    ...(root ? [] : [action('Rename File', 'pencil', renameFile), action('Delete File', 'trash', removeFile, true)]),
    action('Delete Skill', 'trash', removeSkill, true),
  ] }) : null);
</script>

<section id="reader-pane" class="ui-workspace-detail ui-workspace-detail--plain ui-workspace-pane" aria-label="Skill"
  data-testid="skills-reader" inert={app.libraryOpen && !app.wide && !app.compact}>
  <header class="ui-title-bar ui-workspace-pane-header" class:ui-title-bar--centered={app.compact}>
    <ui-button class="ui-toolbar-icon" class:ui-workspace-detail-back={root || !file} class:ui-toolbar-icon--glass={app.compact}
      configuration="plain" image="chevron.backward" aria-label={file && !root ? 'Back to ' + skill.name : 'Back'}
      data-testid="skills-reader-back" onprimaryActionTriggered={back}></ui-button>
    <h2 id="detail-heading" class="ui-title-bar-title ui-title-bar-title--inline" tabindex="-1">{readerTitle()}</h2>
    {#if file}
      <div class="ui-title-bar-actions">
        {#if app.compact}
          <ui-button class="ui-toolbar-icon ui-toolbar-icon--glass" configuration="plain" image="square.and.pencil" aria-label="Edit"
            onprimaryActionTriggered={edit}></ui-button>
        {/if}
        <ui-button class="ui-toolbar-icon" class:ui-toolbar-icon--glass={app.compact} configuration="plain" image="ellipsis.circle"
          aria-label="Skill actions" shows-menu-as-primary-action {menu}></ui-button>
      </div>
    {/if}
  </header>
  <div id="skill-detail" class="ui-workspace-scroll ui-detail-stack reader">
    {#if !file}
      <ui-content-unavailable-view layout="compact" heading-level="2" image="doc.text" text="Select a Skill"
        secondary-text={app.error || 'Open a skill to read its instructions and files.'}></ui-content-unavailable-view>
    {:else}
      <header class="ui-inspector-header hero">
        <ui-icon-tile image={root ? skillSymbol(skill) : 'doc.text'} point-size="26"></ui-icon-tile>
        <div class="ui-list-content">
          <h1 class="ui-inspector-header-title ui-list-title" title={root ? skill.name : file.path}>{root ? skill.name : file.path}</h1>
          <p class="ui-list-title ui-list-value--mono ui-list-secondary">{root ? file.path : skill.name}</p>
        </div>
      </header>
      {#if app.error}<p class="ui-section-footer ui-section-footer--error" role="alert">{app.error}</p>{/if}
      {#if root}
        <section class="ui-section" aria-labelledby="properties-title">
          <h2 id="properties-title" class="ui-section-header">Properties</h2>
          <ul class="ui-list ui-list--inset-grouped">
            {#if skill.name.length > 24}
              <li class="ui-list-row ui-list-row--value"><span class="ui-list-key">Name</span><span class="ui-list-value">{skill.name}</span></li>
            {/if}
            {#if !info.is_front_matter}
              <li class="ui-list-row ui-list-secondary">There is no front matter. Put a description inside a YAML block at the top of SKILL.md.</li>
            {:else if info.description || info.version || info.tags.length}
              <li class="ui-list-row">
                <div class="ui-list-content properties">
                  {#if info.description}<p>{info.description}</p>{/if}
                  {#if info.version || info.tags.length}
                    <div class="ui-action-bar">
                      {#if info.version}<span class="ui-pill"><span>v{info.version}</span></span>{/if}
                      {#each info.tags as tag (tag)}
                        <button class="ui-pill" data-tone="tint" type="button" title={tag} onclick={() => chooseTag(tag)}><span>{tag}</span></button>
                      {/each}
                    </div>
                  {/if}
                </div>
              </li>
            {/if}
            {#each fields as [key, value] (key)}
              <li class="ui-list-row ui-list-row--value"><span class="ui-list-key">{key}</span><span class="ui-list-value">{value}</span></li>
            {/each}
          </ul>
        </section>
        <section class="ui-section" aria-labelledby="files-title">
          <h2 id="files-title" class="ui-section-header">Files</h2>
          <ul class="ui-list ui-list--inset-grouped">
            {#each files as item (item.id)}
              <li>
                <button class="ui-list-row" type="button" aria-label={'Open ' + item.path} title={item.path} onclick={() => openFile(item.id)}>
                  <span class="ui-list-media"><ui-image-view image="doc.text" point-size="17" tint-color="currentColor" aria-hidden="true"></ui-image-view></span>
                  <!-- A file's path in the row's monospaced 15, cut in the middle so its ending stays (decision 009) -->
                  <ui-label class="ui-list-content" text={item.path} font="monospaced:15" text-color="currentColor"
                    number-of-lines="1" line-break-mode="byTruncatingMiddle"></ui-label>
                  <ui-image-view class="ui-list-chevron" image="chevron.forward" point-size="13" symbol-weight="semibold"
                    tint-color="currentColor" aria-hidden="true"></ui-image-view>
                </button>
              </li>
            {:else}
              <li class="ui-list-row ui-list-secondary">No files</li>
            {/each}
          </ul>
        </section>
      {/if}
      {#if markdown}
        <ui-segmented-control class="ui-segmented-control--capsule mode" items="Preview,Source" selectedSegmentIndex={app.mode === 'Preview' ? 0 : 1}
          aria-label="Reading mode" onvalueChanged={event => { app.mode = event.detail.selectedSegmentIndex ? 'Source' : 'Preview'; }}></ui-segmented-control>
      {/if}
      <article class="ui-prose">
        {#if preview}
          {@html renderMarkdown(root ? info.markdown : file.text)}
        {:else}
          <div class="source ui-list-value--mono">
            {#each lines as line, index (index)}
              <div class="source-line"><span class="ui-list-secondary" aria-hidden="true">{index + 1}</span><span>{line || ' '}</span></div>
            {/each}
          </div>
        {/if}
      </article>
    {/if}
  </div>
</section>
