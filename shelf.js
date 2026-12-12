const layouts=['Classic Grid','Realistic Bookshelf','Compact List'];
function libraryViews(){
  return '<h4>Library view</h4><div class="row">'+layouts.map((label,i)=>'<button data-view="'+i+'" class="'+(prefs.view===i?'active':'')+'">'+label+'</button>').join('')+'</div>';
}
function bindViews(){
  for(const el of all('[data-view]'))el.onclick=()=>{
    prefs.view=+el.dataset.view;
    savePrefs();renderShelf();panel.close();
  }
}
