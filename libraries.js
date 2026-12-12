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
function manageRooms(){
 popup('<h2>Libraries</h2><form class="roomForm" id="newRoom"><label>New library<input required maxlength="60" placeholder="e.g. Manga" name="name"></label><button class="primary">Create and open</button></form><div id="roomRows"></div>');
 for(const name of rooms){
   const row=document.createElement("div");
   row.className="roomRow";
   row.innerHTML='<button class="enterRoom">'+esc(name)+' <small>'+library.filter(b=>b.room===name).length+'</small></button><button class="renameRoom">Rename</button>';
   row.querySelector(".enterRoom").onclick=()=>{panel.close();switchRoom(name)};
   row.querySelector(".renameRoom").onclick=()=>{
     popup('<h2>Rename library</h2><form id="renameRoom"><label>Name<input name="name" maxlength="60" required value="'+esc(name)+'"></label><button class="primary">Save name</button></form>');
     $("#renameRoom").onsubmit=e=>saveRoom(e,name);
   };
   $("#roomRows").append(row);
 }
 $("#newRoom").onsubmit=e=>saveRoom(e);
}
async function changeRooms(sources,destination,create){
 // Apply changes to fresh records in one transaction, including empty libraries.
 await transaction(["books","files"],(books,files)=>{
   const request=files.get(catalogKey);
   request.onsuccess=()=>{
    const names=(request.result??rooms).filter(name=>!sources.includes(name));
    if(create)names.push(destination);
    files.put(roomList(names,[]),catalogKey);
   };
   if(!sources.length)return;
   const cursor=books.openCursor();
   cursor.onsuccess=()=>{
     const row=cursor.result;
     if(!row)return;
     if(sources.includes(row.value.room))row.update({...row.value,room:destination});
     row.continue();
   };
 });
}
async function saveRoom(event,old){
 event.preventDefault();
 const name=new FormData(event.target).get("name").trim();
 if(!validRoom(name)||rooms.some(r=>r!==old&&r.toLowerCase()===name.toLowerCase()))return notify("Choose a unique name other than All libraries or Unassigned.");
 await changeRooms(old?[old]:[],name,true);
 panel.close();await refresh();switchRoom(name);
}
$("#libraries").onclick=manageRooms;
