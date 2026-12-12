<script>
  import { count, matches, meta, skillSymbol } from './skill.js';
  import { addSkill, app, listTitle, openSkill, refresh, showLibrary, toggleLibrary, toggleSearch } from './skills.svelte.js';

  let rows = $derived(app.skills.filter(skill => matches(skill, app.tag, app.query)));
  let query = $derived(app.query.trim());
</script>

{#snippet icon(id, image, label, action, extra = {})}
  <ui-button {id} class="ui-toolbar-icon" class:ui-toolbar-icon--glass={app.compact} configuration="plain" {image}
    aria-label={label} onprimaryActionTriggered={action} {...extra}></ui-button>
{/snippet}

<section id="list-pane" class="ui-workspace-list ui-workspace-list--plain ui-workspace-pane" aria-label="Skills"
  data-testid="skills-list-pane" inert={app.libraryOpen && !app.wide && !app.compact}>
  <div class="ui-workspace-pane-header">
    <header class="ui-title-bar">
      <ui-button id="library-toggle" class="ui-toolbar-icon ui-workspace-toggle" class:ui-toolbar-icon--glass={app.compact}
        configuration="plain" image="sidebar.left" aria-label="Library" aria-controls="library-pane" aria-expanded={showLibrary()}
        data-testid="skills-library-toggle" onprimaryActionTriggered={toggleLibrary}></ui-button>
      {#if !app.compact}<h1 id="list-title" class="ui-title-bar-title ui-title-bar-title--inline" tabindex="-1">{listTitle()}</h1>{/if}
      <div class="ui-title-bar-actions">
        {@render icon('search-toggle', 'magnifyingglass', 'Find a skill', toggleSearch,
          { 'aria-controls': 'search', 'aria-expanded': app.searchOpen })}
        {@render icon('add-skill', 'plus', 'Add Skill', addSkill)}
      </div>
    </header>
    {#if app.compact}
      <header class="ui-title-bar"><h1 id="list-title" class="ui-title-bar-title" tabindex="-1">{listTitle()}</h1></header>
    {/if}
    <div class="ui-list-header">
      <p class="ui-list-header-summary count">{count(rows.length, 'skill')}</p>
      {#if app.searchOpen}
        <ui-search-text-field id="search" appearance="grouped" accessibility-label="Find a skill" placeholder="Find a skill"
          text={app.query} oneditingChanged={event => { app.query = event.detail.text; }}></ui-search-text-field>
      {/if}
    </div>
  </div>
  <div id="skill-list" class="ui-workspace-scroll items">
    {#if !app.loaded}
      {#if app.error}
        <ui-content-unavailable-view layout="compact" heading-level="2" image="exclamationmark.triangle" text="Skills Didn’t Load"
          secondary-text={app.error} role="alert">
          <button class="ui-action-button ui-action-button--prominent" type="button" onclick={() => refresh()}>Try Again</button>
        </ui-content-unavailable-view>
      {:else}
        <ui-content-unavailable-view layout="compact" heading-level="2" configuration="loading" text="Loading skills…"
          role="status"></ui-content-unavailable-view>
      {/if}
    {:else if !rows.length && query}
      <ui-content-unavailable-view layout="compact" heading-level="2" image="magnifyingglass" text="No Matching Skills"
        secondary-text={`No skills match “${query}”.`}></ui-content-unavailable-view>
    {:else if !rows.length}
      <ui-content-unavailable-view layout="compact" heading-level="2" image="doc.text" text="No Skills"
        secondary-text="Skills are text bundles agents can read and use.">
        <button class="ui-action-button ui-action-button--prominent" type="button" onclick={addSkill}>Add Skill</button>
      </ui-content-unavailable-view>
    {:else}
      {#if app.error && !app.skill}<p class="ui-section-footer ui-section-footer--error" role="alert">{app.error}</p>{/if}
      <ul class="ui-list ui-list--plain" aria-label={listTitle()}>
        {#each rows as skill (skill.id)}
          <li>
            <button class="ui-list-row ui-list-row--media" type="button" aria-current={app.skill?.id === skill.id}
              onclick={() => openSkill(skill.id, app.compact)}>
              <ui-icon-tile image={skillSymbol(skill)} point-size="20"></ui-icon-tile>
              <span class="ui-list-content">
                <span class="ui-list-title">{skill.name}</span>
                {#if skill.description}<span class="ui-list-subtitle ui-list-secondary">{skill.description}</span>{/if}
                {#if skill.tags.length}
                  <span class="ui-list-footnote ui-list-state" data-tone="tint"><span>{skill.tags.join(' · ')}</span></span>
                {/if}
                <span class="ui-list-footnote ui-list-secondary"><span>{meta(skill)}</span></span>
              </span>
              <ui-image-view class="ui-list-accessory ui-list-chevron ui-workspace-compact-accessory" image="chevron.forward"
                point-size="13" symbol-weight="semibold" tint-color="currentColor" aria-hidden="true"></ui-image-view>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</section>
