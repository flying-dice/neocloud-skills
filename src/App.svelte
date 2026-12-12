<script>
  import { onMount } from 'svelte';
  import { app, showLibrary, start, toggleLibrary } from './skills.svelte.js';
  import Library from './Library.svelte';
  import SkillList from './SkillList.svelte';
  import Reader from './Reader.svelte';
  import Dialogs from './Dialogs.svelte';
  import Editor from './Editor.svelte';

  onMount(start);
</script>

<ui-window draws-system-chrome="false" tint-color="light-dark(#6437a8, #c8a7ff)">
  <main id="workspace" class="ui-workspace" class:show-primary={showLibrary()} class:show-detail={app.page === 'detail'}
    data-testid="skills-workspace">
    <Library />
    <SkillList />
    <Reader />
    <button class="ui-workspace-scrim" type="button" aria-label="Close Library" tabindex="-1" onclick={toggleLibrary}></button>
  </main>
  <p class="ui-toast" role="status" hidden={!app.toast}>{app.toast}</p>
  <Dialogs />
  <Editor />
</ui-window>
