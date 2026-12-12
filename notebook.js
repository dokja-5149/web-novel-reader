const kinds=['Thought','Theory','Prediction','Summary','Event','Moment','Relationship','Character','Quote','Highlight','Custom'];
function notebook(category=''){
  popup('<h2>Novel journal</h2><p>'+esc(current.title)+'</p><div class="row"><button id="newEntry">Write entry</button><button id="characters">Characters</button><button id="exportNotes">Export</button></div><label>Find entries<input type="search" id="findNote"></label><div id="entries"></div>','drawer');
  const entries=current.entries||[];
  $('#newEntry').onclick=()=>entryForm({kind:category||'Thought'});
  $('#characters').textContent=category?'All entries':'Characters';
  $('#characters').onclick=()=>notebook(category?'':'Character');
  $('#exportNotes').onclick=()=>download(new Blob([JSON.stringify(entries,null,2)],{type:'application/json'}),'Journal.json');
  const draw=()=>{
    const q=$('#findNote').value.toLowerCase();
    $('#entries').replaceChildren();
    for(const item of entries){
      if(category&&item.kind!==category||!Object.values(item).join(' ').toLowerCase().includes(q))continue;
      const card=document.createElement('section');
      card.className='note';
      card.innerHTML='<small>'+esc(item.kind)+' · '+esc(item.chapter)+' · '+new Date(item.updated).toLocaleDateString()+'</small><p>'+esc(item.passage)+'</p><b>'+esc(item.body)+'</b><small>'+esc(item.tags)+'</small><div class="row"><button>Go to page</button><button>Edit</button></div>';
      const [goBtn,editBtn]=card.querySelectorAll('button');
      goBtn.onclick=()=>{panel.close();if(!original()&&Number.isInteger(item.start))go(pageFor(item.start));else jumpTo(item.at)};
      editBtn.onclick=()=>entryForm(item);
      $('#entries').append(card);
    }
    if(!$('#entries').children.length)$('#entries').textContent='No entries here yet.';
  };
  $('#findNote').oninput=draw;draw();
}
function entryForm(item){
  const entries=current.entries??=[];
  const old=entries.indexOf(item);
  popup('<h2>'+esc(item.kind)+'</h2><form id="record"><label>Category<select name="kind">'+kinds.map(k=>'<option '+(item.kind===k?'selected':'')+'>'+k+'</option>').join('')+'</select></label><p>'+esc(item.passage)+'</p>'+
    (item.passage?'<label>Colour<select name="color">'+['Amber','Rose','Mint','Blue'].map(c=>'<option '+(item.color===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label>':'')+
    '<label>Chapter<input name="chapter" value="'+esc(item.chapter??activeChapter()?.name)+'"></label><label>Tags<input name="tags" value="'+esc(item.tags)+'"></label>'+
    '<label>Notes<textarea name="body" '+(item.passage?'':'required')+'>'+esc(item.body)+'</textarea></label><details '+(item.kind==='Character'?'open':'')+'><summary>Character glossary</summary>'+
    ['Name','Aliases','Relationships','Events'].map(key=>'<label>'+key+'<input name="'+key+'" value="'+esc(item[key])+'"></label>').join('')+'</details>'+
    '<div class="row"><button class="primary">Save entry</button>'+(old>=0?'<button type="button" id="removeEntry">Delete</button>':'')+'</div></form>');
  const done=async()=>{await saveMeta(current);paintRanges();notebook()};
  if(old>=0)$('#removeEntry').onclick=()=>{if(confirm('Delete entry?')){entries.splice(old,1);done()}};
  $('#record').onsubmit=e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(e.target));
    Object.assign(item,{at:current.position,created:Date.now()}, {...item,...data,updated:Date.now()});
    if(old<0)entries.unshift(item);
    done();
  };
}
function chapterTools(){
  $('#sections').insertAdjacentHTML('beforebegin','<div class="row"><button id="journal">Journal</button><button id="chapterEdit">Chapter here</button><button id="nameMark">Name bookmark</button></div>');
  $('#journal').onclick=()=>notebook();
  $('#nameMark').onclick=()=>{
    const at=current.position,labels=current.labels??={};
    const name=prompt('Bookmark name and description',labels[at]||activeChapter()?.name||'');
    if(name===null)return;
    labels[at]=name;if(!current.marks.includes(at))current.marks.push(at);
    updateDock();contents();
  };
  $('#chapterEdit').onclick=()=>{
    const at=current.position,list=current.customChapters??=[];
    const name=prompt('Chapter title · clear to remove custom heading',chapters.find(c=>c.at===at)?.name||'');
    if(name===null)return;
    current.customChapters=list.filter(c=>c.at!==at);
    if(name.trim())current.customChapters.push({at,name});
    rebuildChapters();layout();contents();
  };
}
let baseChapters=[];
function rebuildChapters(){
  const custom=(current.customChapters||[]).filter(c=>Number.isInteger(c.at)&&typeof c.name==='string');
  chapters=[...baseChapters.filter(c=>!custom.some(x=>x.at===c.at)),...custom].sort((a,b)=>a.at-b.at);
}
function pageFor(offset){return Math.max(0,starts.findLastIndex(s=>s<=offset))}
function paintRanges(){}
