let session,activity=Date.now(),lastTick=Date.now();
for(const event of ['keydown','pointerdown','wheel','scroll','touchstart'])document.addEventListener(event,()=>activity=Date.now(),{passive:true,capture:true});
function track(){
  const now=Date.now(),elapsed=now-lastTick;lastTick=now;
  if(!current||!prefs.statistics||panel.open||document.hidden||elapsed>15000||(!speaking&&now-activity>120000))return;
  const day=new Date().toDateString();
  if(!session||session.book!==current.id||session.day!==day||now-session.end>180000){
    session={book:current.id,day,start:now,end:now,ms:0,pages:0,chapters:0};
    (current.sessions??=[]).push(session);
  }
  session.end=now;session.ms+=elapsed;
  if(session.at!==current.position){
    session.pages+=Math.min(columns,total()-index);
    const chapter=activeChapter()?.at;
    if(session.chapter!=null&&chapter>session.chapter)session.chapters++;
    session.chapter=chapter;
    session.at=current.position;
  }
  if(now-session.start<5000||Math.floor(session.ms/30000)!==Math.floor((session.ms-elapsed)/30000))saveMeta(current);
}
setInterval(track,4000);
document.addEventListener('visibilitychange',()=>{
  lastTick=Date.now();
  if(document.hidden&&current)saveMeta(current);
});
function dashboard(){
  popup('<h2>Reading history</h2>'+field('statistics','Track active reading locally')+'<label>Period<select id="period"><option>Day</option><option>Week</option><option>Month</option><option>Year</option><option selected>All time</option></select></label><label>Book<select id="which"><option value="">All books</option>'+library.map((b,i)=>'<option value="'+i+'">'+esc(b.title)+'</option>').join('')+'</select></label><div id="metrics"></div><button id="resetStats">Clear all reading sessions</button>');
  $('[data-pref=statistics]').onchange=e=>{prefs.statistics=e.target.checked;savePrefs()};
  function draw(){
    const books=$('#which').value===''?library:[library[$('#which').value]];
    const since=new Date();since.setHours(0,0,0,0);
    switch($('#period').value){
      case 'Week':since.setDate(since.getDate()-(since.getDay()+6)%7);break;
      case 'Month':since.setDate(1);break;
      case 'Year':since.setMonth(0,1);break;
      case 'All time':since.setTime(0);
    }
    const logs=books.flatMap(b=>(b.sessions||[]).filter(s=>s.start>=since).map(s=>({...s,title:b.title}))).sort((a,b)=>b.start-a.start);
    const sum=k=>logs.reduce((a,s)=>a+(+s[k]||0),0);
    const time=ms=>ms<60000?Math.round(ms/1000)+'s':Math.round(ms/60000)+' min';
    const peak=logs.reduce((a,s)=>Math.max(a,+s.ms||0),1);
    $('#metrics').innerHTML='<h3>'+time(sum('ms'))+' · '+sum('pages')+' pages viewed</h3><p>'+sum('chapters')+' chapter advances · '+books.filter(b=>b.completed>=since&&b.completed).length+' books completed</p><p>'+logs.length+' sessions · '+time(sum('ms')/(logs.length||1))+' average</p>'+logs.slice(0,50).map(s=>'<small>'+esc(s.title)+' · '+new Date(s.start).toLocaleDateString()+' · '+time(s.ms)+'</small><meter min="0" max="'+peak+'" value="'+(+s.ms||0)+'"></meter>').join('');
  }
  $('#period').onchange=$('#which').onchange=draw;draw();
  $('#resetStats').onclick=async()=>{
    if(!confirm('Remove session history for every book? Progress and reading statuses will stay.'))return;
    await transaction(['books'],store=>{for(const b of library)store.put({...b,sessions:[]},b.id)});
    session=null;await refresh();dashboard();
  };
}
