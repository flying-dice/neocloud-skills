const app = new Framework7({ el:'#app', name:'Skills', theme:'ios', darkMode:'auto', panel:{visibleBreakpoint:900} });
app.views.create('.view-main');
app.searchbar.create({el:'.searchbar',customSearch:true});
const md = window.markdownit({html:false,linkify:true,breaks:true});
const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c=>({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[c]);
const icon = name => `<i class="f7-icons" aria-hidden="true">${name}</i>`;
const fold = str => String(str).toLocaleLowerCase();
const params = new URLSearchParams(location.search);
const state = { skills:[], skill:null, file:null, tag:'', query:'', mode:'Preview', show:params.has('skill'), error:'', loaded:false };
let pending = false;
let fileEditor;
let generation = 0;
const mainFile = () => state.skill?.files.find(file => file.path === 'SKILL.md');
const isMarkdown = file => file && /\.(?:md|markdown)$/i.test(file.path);
const selected = () => state.skill?.files.find(file => file.id === state.file) || mainFile();

async function api(path, method='GET', data) {
  const result = await fetch(`api/${path}`, { method,
    headers: data === undefined ? {} : {'Content-Type':'application/json'},
    body: data === undefined ? undefined : JSON.stringify(data) });
  if (result.status === 204) return;
  const reply = await result.json();
  if (!result.ok) throw Object.assign(new Error(reply.error || 'Skills did not answer.'), {status:result.status});
  return reply;
}
function toast(text) { app.toast.create({text,closeTimeout:2200}).open(); }
function error(failure) { state.error = failure.message; render(); }

async function refresh({initial=false, quiet=false}={}) {
  if (pending) return;
  pending = true;
  try {
    const result = await api('skills');
    const changed = !state.loaded || JSON.stringify(result.skills) !== JSON.stringify(state.skills);
    state.skills = result.skills;
    if (state.tag && !state.skills.some(skill => skill.tags.includes(state.tag))) state.tag = '';
    state.loaded = true;
    if (initial && Number(params.get('skill'))) await openSkill(Number(params.get('skill')));
    else if (state.skill && state.skills.some(skill => skill.id === state.skill.id)) {
      if (!fileEditor) {
        const revision = generation;
        const current = await api(`skills/${state.skill.id}`);
        if (revision === generation && JSON.stringify(current) !== JSON.stringify(state.skill)) {
          state.skill = current;
          render();
          return;
        }
      }
    } else if (state.skill) {
      state.skill = null;
      state.file = null;
      state.show = false;
      state.error = 'This skill was deleted elsewhere.';
      render();
      return;
    }
    if (changed || !quiet) render();
  } catch (failure) {
    if (!quiet) error(failure);
  } finally {
    pending=false;
  }
}
async function openSkill(id) {
  const request = ++generation;
  const skill = await api(`skills/${id}`);
  if (request !== generation) return;
  state.skill = skill;
  state.file = null;
  state.mode = 'Preview';
  state.show = true;
  state.error = '';
  render();
  $('#skill-detail').scrollTop = 0;
}
function libraryRow(label, symbol, tag, count) {
  return `<li><a href="#tag" class="item-content item-link external ${state.tag === tag ? 'selected' : ''}" data-action="tag" data-tag="${esc(tag)}">
    <div class="item-media">${icon(symbol)}</div><div class="item-inner"><div class="item-title">${esc(label)}</div><div class="item-after">${count}</div></div>
  </a></li>`;
}
function chip(text, action) {
  if (action) return `<a class="chip external" href="#tag" data-action="tag" data-tag="${esc(text)}"><span class="chip-label">${esc(text)}</span></a>`;
  return `<div class="chip"><span class="chip-label">${esc(text)}</span></div>`;
}
function render() {
  const tags = new Map();
  for (const skill of state.skills) for (const tag of skill.tags) tags.set(tag,(tags.get(tag) || 0) + 1);
  $('#library').innerHTML = `<div class="list list-strong inset"><ul>
    ${libraryRow('All Skills','square_stack','',state.skills.length)}</ul></div>
    ${tags.size ? `<div class="block-title">Tags</div><div class="list list-strong inset"><ul>
      ${[...tags].sort(([a],[b]) => a.localeCompare(b)).map(([tag,count])=>libraryRow(tag,'tag',tag,count)).join('')}</ul></div>` : ''}`;
  const query=fold(state.query.trim());
  const matches=state.skills.filter(skill => (!state.tag || skill.tags.includes(state.tag)) &&
    (!query || fold(skill.name+' '+skill.description+' '+skill.tags.join(' ')).includes(query)));
  $('#list-heading').innerHTML = `<h1>${esc(state.tag || 'All Skills')}</h1><p class="meta">${matches.length} ${matches.length === 1 ? 'skill' : 'skills'}</p>`;
  $('#skill-list').innerHTML = matches.length ? `<div class="list media-list inset list-dividers-ios"><ul>
    ${matches.map(skill => `<li><a class="item-link item-content external ${state.skill?.id === skill.id ? 'selected' : ''}" href="#skill" data-action="skill" data-id="${skill.id}">
    <div class="item-media">${icon('checkmark_seal')}</div><div class="item-inner">
    <div class="item-title">${esc(skill.name)}</div><div class="item-text">${esc(skill.description)}</div>
    <div class="meta">${esc(skill.tags.join(' · '))}</div><div class="meta">${skill.version ? 'v'+esc(skill.version)+' · ' : ''}${skill.count ? `${skill.count} ${skill.count===1 ? 'file' : 'files'}` : 'No files'}</div>
    </div></a></li>`).join('')}
    </ul></div>` : `<div class="block">
      <strong>${state.loaded ? 'No Skills' : 'Skills Didn’t Load'}</strong>
      <p>${query || state.tag ? 'Try another search or tag.' : 'Skills are text bundles agents can read and use.'}</p>
      <button class="button button-fill" data-action="${state.loaded ? 'add-skill' : 'retry'}">${state.loaded ? 'Add Skill' : 'Try Again'}</button></div>`;
  renderDetail();
}
function tabs(active, labels, action='mode') {
  return `<div class="segmented segmented-strong" role="group" aria-label="File mode">
    ${labels.map(label => `<button class="button ${active===label ? 'button-active' : ''}" aria-pressed="${active===label}" data-action="${action}" data-value="${label}">${label}</button>`).join('')}
  </div>`;
}
function safeMarkdown(text) {
  const target = document.createElement('template');
  target.innerHTML = md.render(text);
  for (const a of target.content.querySelectorAll('a[href]')) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  for (const table of target.content.querySelectorAll('table')) {
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    table.replaceWith(wrap);
    wrap.append(table);
  }
  return target.innerHTML;
}
function stripFront(text) {
  return text.replace(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n/, '');
}
function sourceLines(text) {
  return text.split('\n').map((line,i)=>`<div class="source-line"><span aria-hidden="true">${i+1}</span><span>${esc(line) || ' '}</span></div>`).join('');
}
function renderDetail() {
  const skill = state.skill;
  $('.workspace').classList.toggle('show-skill', state.show);
  for (const control of document.querySelectorAll('.detail-action')) control.hidden = !skill;
  if (!skill) {
    $('#skill-detail').innerHTML = `<div class="paper"><h1>Select a Skill</h1>
    ${state.error ? `<p role="alert">${esc(state.error)}</p>` : '<p class="meta">Open a skill to read its instructions and files.</p>'}</div>`;
    return;
  }
  const file = selected();
  const root = file.path === 'SKILL.md';
  const info = skill.metadata;
  const notice = state.error ? `<p role="alert">${esc(state.error)}</p>` : '';
  const properties = info.is_front_matter
    ? `<div class="card"><div class="card-content card-content-padding">
      <div>${esc(info.description)}</div>
      <div>${info.version ? chip('v'+info.version) : ''}${info.tags.map(tag => chip(tag,true)).join('')}</div>
      ${Object.entries(info.fields).filter(([key])=>key!=='name').map(([key,value])=>`<div><strong>${esc(key)}</strong> ${esc(typeof value==='string' ? value : JSON.stringify(value))}</div>`).join('')}
      </div></div>`
    : '<div class="card"><div class="card-content card-content-padding meta">There is no front matter. Put a description inside a YAML block at the top of SKILL.md.</div></div>';
  $('#skill-detail').innerHTML = `<div class="paper">
    <div class="skill-title"><span class="skill-mark">${icon('checkmark_seal')}</span>
      <div><h1>${esc(root ? skill.name : file.path)}</h1><div class="meta">${esc(root ? file.path : skill.name)}</div></div></div>
    ${notice}
    ${root ? `<h2>Properties</h2>${properties}
      <h2>Files</h2><div class="list list-strong inset list-dividers-ios"><ul>
      ${skill.files.filter(item=>item.path!=='SKILL.md').map(item => `<li><a class="item-link item-content external" href="#file" data-action="file" data-id="${item.id}" aria-label="Open ${esc(item.path)}">
        <div class="item-media">${icon('doc_text')}</div><div class="item-inner"><div class="item-title">${esc(item.path)}</div></div></a></li>`).join('')
      || '<li class="item-content"><div class="item-inner meta">No files</div></li>'}
      </ul></div>` : `<button class="button" data-action="root">${esc(skill.name)}</button>`}
    ${isMarkdown(file) ? tabs(state.mode,['Preview','Source']) : ''}
    <article>${isMarkdown(file) && state.mode === 'Preview'
      ? safeMarkdown(root ? info.markdown : file.text) : sourceLines(file.text)}</article>
  </div>`;
}
function formDialog(title, fields, submit) {
  const dialog = app.dialog.create({
    title,
    content: `<div class="list list-strong list-dividers-ios no-margin"><ul>${fields}</ul></div><p class="meta form-status" role="alert"></p>`,
    buttons: [{text:'Cancel'},{text:'Save',bold:true}],
    closeByBackdropClick: false,
    onClick(instance,index) {
      if(index!==1) return;
      const values=Object.fromEntries([...instance.el.querySelectorAll('[name]')].map(field=>[field.name,field.value]));
      submit(values).then(()=>instance.close()).catch(failure=>{
        instance.el.querySelector('.form-status').textContent=failure.message;
      });
    },
    destroyOnClose:true,
  });
  dialog.params.buttons[1].close=false;
  dialog.open();
}
function field(label,name,max,value='',area=false) {
  return `<li class="item-content item-input"><label class="item-inner">
    <span class="item-title item-label">${label}</span><span class="item-input-wrap">${area
      ? `<textarea name="${name}" maxlength="${max}">${esc(value)}</textarea>`
      : `<input name="${name}" maxlength="${max}" value="${esc(value)}">`}</span></label></li>`;
}
function addSkill() {
  formDialog('Add Skill',field('Name','name',64)+field('Description','description',1000,'',true),async body=>{
    const made=await api('skills','POST',body);
    state.tag=state.query='';
    $('#search').value='';
    await refresh();
    await openSkill(made.id);
  });
}
function addFile() {
  formDialog('Add File',field('Path','path',500),async body=>{
    const skill = state.skill.id;
    const file = await api(`skills/${skill}/files`,'POST',body);
    await openSkill(skill);
    state.file = file.id;
    renderDetail();
    editor();
  });
}
function renameSkill() {
  const skill=state.skill;
  formDialog('Rename Skill',field('Name','name',64,skill.name),async body=>{
    await api(`skills/${skill.id}`,'PATCH',body);
    await refresh();
    await openSkill(skill.id);
  });
}
function renameFile() {
  const skill=state.skill;
  const file=selected();
  formDialog('Rename File',field('Path','path',500,file.path),async body=>{
    await api(`skills/${skill.id}/files/${file.id}`,'PATCH',body);
    await openSkill(skill.id);
    state.file=file.id; renderDetail();
  });
}
function more() {
  const file=selected();
  const skill=state.skill;
  const confirm = (title,endpoint,deletedSkill=false) => app.dialog.confirm(title,async ()=>{
    try {
      await api(endpoint,'DELETE');
      if (deletedSkill) {state.skill=null;state.show=false;await refresh();}
      else await openSkill(skill.id);
    } catch (failure) {error(failure);}
  });
  const items=[
    {text:'Add File',onClick:addFile},
    {text:'Rename Skill',onClick:renameSkill},
    {text:'Copy Text',onClick:()=>navigator.clipboard.writeText(file.text).then(()=>toast('Copied')).catch(error)},
  ];
  if(file.path!=='SKILL.md') {
    items.push({text:'Rename File',onClick:renameFile});
    items.push({text:'Delete File',color:'red',onClick:()=>confirm(`Delete “${esc(file.path)}”?`,`skills/${skill.id}/files/${file.id}`)});
  }
  items.push({text:'Delete Skill',color:'red',onClick:()=>confirm(`Delete “${esc(skill.name)}”? Agents given this skill earlier keep their copy.`,`skills/${skill.id}`,true)});
  app.actions.create({buttons:[items,[{text:'Cancel',bold:true}]]}).open();
}
function editor() {
  const skill=state.skill;
  const file=selected();
  if (!file || fileEditor) return;
  let mode='Write';
  const popup=app.popup.create({closeByBackdropClick:false,closeOnEscape:false,
    content:`<div class="popup"><div class="view"><div class="page">
      <div class="navbar"><div class="navbar-inner"><div class="left"><button class="link cancel-editor">Cancel</button></div>
      <div class="title">${esc(file.path)}</div><div class="right"><button class="link save-editor" disabled>Save</button></div></div></div>
      <div class="page-content"><div class="editor-body">
        ${isMarkdown(file) ? tabs(mode,['Write','Preview'],'editor-mode') : ''}
        <textarea aria-label="File text" spellcheck="false">${esc(file.text)}</textarea>
        <article class="editor-preview" hidden></article>
        <footer class="meta" aria-live="polite"></footer><p role="alert"></p>
      </div></div></div></div></div>`,
    on:{closed(instance){fileEditor=null;instance.destroy();}},
  });
  fileEditor=popup;
  const input=popup.el.querySelector('textarea');
  const save=popup.el.querySelector('.save-editor');
  const notice=popup.el.querySelector('[role="alert"]');
  const grapheme = new Intl.Segmenter(undefined,{granularity:'grapheme'});
  function update() {
    const length=Array.from(grapheme.segment(input.value)).length;
    save.disabled=input.value===file.text || length>200000 || (file.path==='SKILL.md' && !input.value.trim());
    popup.el.querySelector('footer').textContent=`${input.value.split('\n').length} lines · ${length} characters`;
  }
  popup.el.querySelector('.cancel-editor').onclick=()=>{
    if(input.value===file.text) popup.close();
    else app.dialog.confirm('You have unsaved changes. Discard changes?',()=>popup.close());
  };
  save.onclick=async()=>{
    save.disabled=true;
    try {
      await api(`skills/${skill.id}/files/${file.id}`,'PATCH',{text:input.value,revision:file.revision});
      popup.close();
      await openSkill(skill.id);
      state.file=file.id;renderDetail();
      await refresh();
    } catch (failure) {
      notice.textContent=failure.message;
      update();
    }
  };
  for (const button of popup.el.querySelectorAll('[data-action="editor-mode"]')) button.onclick=()=>{
    mode=button.dataset.value;
    const preview=popup.el.querySelector('.editor-preview');
    preview.innerHTML=mode==='Preview' ? safeMarkdown(file.path==='SKILL.md' ? stripFront(input.value) : input.value) : '';
    preview.hidden=mode!=='Preview';
    input.hidden=mode==='Preview';
    for (const tab of popup.el.querySelectorAll('[data-action="editor-mode"]')) {
      tab.classList.toggle('button-active',tab===button);
      tab.setAttribute('aria-pressed',String(tab===button));
    }
  };
  input.oninput=update;
  update();
  popup.open();
}
document.addEventListener('click',async event=>{
  const control=event.target.closest('[data-action]');
  if(!control)return;
  if(control.tagName==='A')event.preventDefault();
  try {
    switch(control.dataset.action){
      case 'tag':
        state.tag=control.dataset.tag;state.query='';$('#search').value='';
        if (state.tag && state.skill && !state.skill.metadata.tags.includes(state.tag)) {
          generation += 1; state.skill = null; state.file = null; state.show = false;
        }
        app.panel.close('.panel-left');render();break;
      case 'skill': await openSkill(Number(control.dataset.id));break;
      case 'file':
        state.file=Number(control.dataset.id);state.mode='Preview';renderDetail();break;
      case 'back':
        if(state.file&&selected().path!=='SKILL.md')state.file=null;
        else state.show=false;
        state.mode='Preview';renderDetail();break;
      case 'root':state.file=null;state.mode='Preview';renderDetail();break;
      case 'mode':state.mode=control.dataset.value;renderDetail();break;
      case 'add-skill':addSkill();break;
      case 'more':more();break;
      case 'edit':editor();break;
      case 'retry':await refresh();break;
    }
  } catch(failure){error(failure);}
});
$('#search').addEventListener('input',event=>{ state.query=event.target.value;render(); });
window.addEventListener('online',()=>refresh());
setInterval(()=>{if(!document.hidden)refresh({quiet:true});},5000);
refresh({initial:true});
