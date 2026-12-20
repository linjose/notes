(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const make = (type, text, cls) => {
    const n = document.createElement(type);
    if (text) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const press = (button, on) => button.setAttribute('aria-pressed', String(on));
  const small = window.matchMedia('(max-width:780px)');
  const topics = new Map(), tags = new Map(), months = new Map();
  const increment = (map,k) => map.set(k,(map.get(k)||0)+1);
  let selection = '', kind = '', limit = 10, expanded = false, mode = '';
  const rows = Array.from($('cards').querySelectorAll('.entry'), el => {
    const link = el.querySelector('.article-link'), date = el.querySelector('time').dateTime;
    const topic = el.dataset.topic;
    const labels = [...el.querySelectorAll('.labels span')];
    const keys = [...new Set(labels.map(l=>l.textContent).concat(el.dataset.tags.split('|')).map(t=>t.trim()).filter(Boolean))];
    const text = [link.textContent, el.querySelector('p').textContent, topic, ...keys, date].join(' ').toLowerCase();
    increment(topics,topic);
    keys.forEach(k => increment(tags,k));
    labels.forEach(label=>{
      const key=label.textContent, button=make('button',key);
      button.onclick=()=>filterBy('tag',key);
      label.replaceChildren(button);
    });
    return {el,link,date,topic,keys,text};
  });
  rows.sort((a,b)=>b.date.localeCompare(a.date));
  rows.forEach(r=>{
    $('cards').append(r.el);
    const month = r.date.slice(0,7);
    if(!months.has(month)) months.set(month,[]);
    months.get(month).push(r);
  });
  function filterBy(type,val){
    if (selection===val && kind===type) { type=''; val=''; }
    kind=type;selection=val;limit=10;$('query').value='';
    if(small.matches) show('');
    update();
    document.querySelector('.feed').scrollIntoView({block:'start'});
  }
  function addTopic(name,count){
    const b=make('button',name || '全部文章','row');
    b.dataset.value=name;
    b.append(make('span',String(count)));
    b.onclick=()=>filterBy(name?'topic':'',name);
    $('cats').append(b);
  }
  addTopic('',rows.length);
  topics.forEach((count,name)=>addTopic(name,count));
  const sortedTags=[...tags].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-TW'));
  sortedTags.forEach(([key,count])=>{
    const b=make('button',key,'tag');
    b.title=key+' · '+count+' 篇';
    b.onclick=()=>filterBy('tag',key);
    $('tags').append(b);
  });
  function showTags(){
    [...$('tags').children].forEach((b,i)=>{
      const current=kind==='tag'&&b.textContent===selection;
      press(b,current);
      b.hidden=i>=12&&!expanded&&!current;
    });
    $('expand').hidden=sortedTags.length<=12;
    $('expand').textContent=expanded?'收合標籤 −':'顯示全部標籤 ＋';
    $('expand').setAttribute('aria-expanded',String(expanded));
  }
  $('expand').onclick=()=>{expanded=!expanded;showTags();};
  months.forEach((posts,month)=>{
    const group=make('details'), head=make('summary',month.slice(0,4)+' 年 '+Number(month.slice(5))+' 月');
    head.append(make('span',posts.length+' 篇'));
    group.open=!$('months').children.length;
    group.append(head);
    for(const item of posts){
      const link=make('a','','archive-link'), day=make('time',item.date.slice(-2));
      link.href=item.link.getAttribute('href');
      day.dateTime=item.date;
      link.append(day,make('span',item.link.textContent));
      group.append(link);
    }
    $('months').append(group);
  });
  function show(which){
    mode=which;
    for(const [id,button] of [['topics','byTopic'],['months','byMonth']]){
      $(id).hidden=id!==mode;press($(button),id===mode);
      $(button).setAttribute('aria-expanded',String(id===mode));
    }
  }
  $('byTopic').onclick=()=>show(small.matches&&mode==='topics'?'':'topics');
  $('byMonth').onclick=()=>show(small.matches&&mode==='months'?'':'months');
  small.addEventListener('change',()=>show(small.matches?'':mode||'topics'));
  function update(){
    const query=$('query').value.trim().toLowerCase();
    const terms=query.split(/\s+/);
    let n=0;
    rows.forEach(row=>{
      const ok=(!selection||(kind==='tag'?row.keys.includes(selection):row.topic===selection))&&terms.every(word=>row.text.includes(word));
      row.el.hidden=!(ok && ++n<=limit);
    });
    $('total').textContent=n+' 篇';
    $('heading').textContent=selection || (query?'搜尋結果':'最新文章');
    $('reset').hidden=!(selection||query);
    $('more').hidden=n<=limit;
    $('empty').hidden=n!==0;
    for(const b of $('cats').children) press(b,kind!=='tag'&&b.dataset.value===selection);
    showTags();
  }
  $('query').oninput=()=>{limit=10;update();};
  $('reset').onclick=()=>filterBy('','');
  $('more').onclick=()=>{
    const prev=rows.filter(r=>!r.el.hidden).length;
    limit+=10;update();
    rows.filter(r=>!r.el.hidden)[prev]?.link.focus({preventScroll:true});
  };
  show(small.matches?'':'topics');update();
  document.querySelectorAll('.js').forEach(el=>el.hidden=false);

  // 留在同一分頁的列表狀態，不把關鍵字寫進網址。
  const side = document.querySelector('.side');
  const storageKey = 'notes:list:' + location.pathname.replace(/index\.html$/, '');
  function snapshot(link) {
    return {
      article: new URL(link.href,location.href).pathname,
      query: $('query').value, kind, selection, limit, expanded, mode,
      open: [...$('months').children].map(d=>d.open),
      scroll: [window.scrollY, side.scrollTop, $('topics').scrollTop, $('months').scrollTop]
    };
  }
  function remember(event) {
    const link=event.target.closest('a.article-link, a.archive-link');
    if(!link || event.defaultPrevented || location.protocol==='file:') return;
    const state=snapshot(link);
    try { history.replaceState({...history.state,notesList:state},''); } catch {}
    try { sessionStorage.setItem(storageKey,JSON.stringify(state)); } catch {}
  }
  $('page').addEventListener('click',remember);
  $('page').addEventListener('auxclick',remember);
  function savedList(){
    if(location.hash!=='#return-to-list') return history.state?.notesList;
    let state;
    try {
      const saved=JSON.parse(sessionStorage.getItem(storageKey));
      const source=new URL(document.referrer);
      if(source.origin===location.origin && source.pathname===saved?.article) state=saved;
    } catch {}
    try { history.replaceState({...history.state,notesList:state},'',location.pathname+location.search); } catch {}
    return state;
  }
  const saved=savedList();
  if(saved && Array.isArray(saved.scroll) && Array.isArray(saved.open)){
    const available=saved.kind==='tag'?tags:topics;
    if(available.has(saved.selection)){selection=saved.selection;kind=saved.kind;}
    $('query').value=saved.query||'';
    limit=Math.max(10,Math.min(rows.length,Number(saved.limit)||10));
    expanded=!!saved.expanded;
    [...$('months').children].forEach((d,i)=>{ d.open=!!saved.open[i]; });
    show(saved.mode==='months'?'months':saved.mode==='topics'||!small.matches?'topics':'');
    update();
    requestAnimationFrame(()=>{
      side.scrollTop=saved.scroll[1]||0;
      $('topics').scrollTop=saved.scroll[2]||0;
      $('months').scrollTop=saved.scroll[3]||0;
      window.scrollTo(0,saved.scroll[0]||0);
    });
  }
})();
