<script>
  import { tagCounts } from './skill.js';
  import { app, chooseTag } from './skills.svelte.js';

  let tags = $derived(tagCounts(app.skills));
</script>

{#snippet row(label, symbol, tag, total)}
  {@const identity = tag ? 'tag-' + tag : 'all'}
  <li>
    <button class="ui-list-row ui-list-row--sidebar" type="button" aria-current={!app.compact && app.tag === tag}
      data-testid={'skills-library-row-' + identity} onclick={() => chooseTag(tag)}>
      <span class="ui-list-media"><ui-image-view image={symbol} point-size="17" tint-color="currentColor" aria-hidden="true"></ui-image-view></span>
      <span class="ui-list-title" data-testid={'skills-library-label-' + identity}>{label}</span>
      <span class="ui-list-secondary">{total}</span>
      <ui-image-view class="ui-list-chevron ui-workspace-compact-accessory" image="chevron.forward" point-size="13"
        symbol-weight="semibold" tint-color="currentColor" aria-hidden="true"></ui-image-view>
    </button>
  </li>
{/snippet}

<aside id="library-pane" class="ui-workspace-primary ui-workspace-pane" aria-label="Library" data-testid="skills-library">
  <header class="ui-title-bar">
    <h1 id="library-title" class="ui-title-bar-title" class:ui-title-bar-title--inline={!app.compact} tabindex="-1"
      data-testid="skills-library-title">Library</h1>
  </header>
  <nav id="library" class="ui-workspace-scroll ui-sidebar-content library" aria-label="Library">
    <ul class="ui-list ui-list--spaced">
      {@render row('All Skills', 'square.stack', '', app.skills.length)}
    </ul>
    {#if tags.length}
      <section class="ui-section tags" aria-labelledby="tags-title">
        <h2 id="tags-title" class="ui-section-header ui-section-header--caps">Tags</h2>
        <ul class="ui-list ui-list--spaced">
          {#each tags as [tag, total] (tag)}{@render row(tag, 'tag', tag, total)}{/each}
        </ul>
      </section>
    {/if}
  </nav>
</aside>
