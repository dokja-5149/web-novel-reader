// A reserved non-UUID key keeps empty libraries without changing the v1 schema.
const catalogKey="library-names";
const starterRooms=["Web Novels","Light Novels"];
let rooms=[];
function validRoom(name){
 return typeof name==="string" && name===name.trim() && name.length>0 && name.length<=60 && !["*","all libraries","unassigned"].includes(name.toLowerCase());
}
function roomList(names,books){
 return [...new Set([...names,...books.map(b=>b.room)].filter(validRoom))].sort((a,b)=>a.localeCompare(b));
}
function activeBooks(){
 if(prefs.room==="*")return library;
 return library.filter(b=>(b.room||"")===prefs.room);
}
function roomOptions(selected, names=rooms,includeAll=false){
 const options=[...(includeAll?["*"]:[]),...names,""];
 return options.map(name=>'<option value="'+esc(name)+'" '+(selected===name?'selected':'')+'>'+esc(name==="*"?"All libraries":name||"Unassigned")+'</option>').join("");
}
function switchRoom(name){
 prefs.room=name;
 prefs.group="All books";prefs.facet="";
 $("#query").value="";
 savePrefs();renderShelf();
}
function drawRooms(){
 const select=$("#room");
 select.innerHTML=roomOptions(prefs.room,rooms,true);
 const counts=new Map();
 for(const b of library)counts.set(b.room||"",(counts.get(b.room||"")||0)+1);
 for(const option of select.options)option.textContent+=" · "+(option.value==="*"?library.length:counts.get(option.value)||0);
}
$("#room").onchange=e=>switchRoom(e.target.value);
