'use strict';
(() => {
const {W,H,key,X,Y,dist,chapters,start,living,at,ground,pass,paths,reach,targets,forecast,refreshable,act,beginEnemy,nextTurn,plan}=War;
const $=id=>document.getElementById(id), map=$('map'), ctx=map.getContext('2d');
const shapes={
  sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
  speed:'M2 6l8 6-8 6z M12 6l8 6-8 6z',menu:'M4 5h16M4 12h16M4 19h16',
  help:'M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 5 2.3q-2 1.2-2 3M12 17h.01',
  flag:'M5 22V3m0 1c6-6 9 5 16 0v10c-7 5-10-6-16 0',
  target:'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5m0 5 9-9M16 8V5l4-4v3h3l-4 4z',
  next:'M9 5l7 7-7 7',end:'M4 6v6h15m-6-6 6 6-6 6',
  danger:'M1 12q11-16 22 0-11 16-22 0M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  sword:'M3 21l5-5m-4-4 8 8M7 14 18 3l4-1-1 5-11 10',
  bow:'M3 20Q1 1 20 3L3 20zm0 1L21 3m-5 0h5v5',
  magic:'M12 1l3 8 7 3-7 3-3 8-3-8-7-3 7-3z',
  heal:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',back:'M10 5l-7 6 7 6M4 11h10q7 0 7 8',
  wait:'M12 2a10 10 0 1 1-.01 0M12 6v6l4 2', potion:'M9 2h6m-5 1v5a7 7 0 1 0 4 0V3M6 14h12',
  land:'M1 19 8 6l7 13H1zm12-6 4-8 6 14h-8',arrow:'M3 12h17m-6-6 6 6-6 6',
  cursor:'M4 3l16 10-7 1 4 6-3 2-4-7-4 5Z',log:'M4 3h16v18H4z M8 8h8M8 12h8M8 16h5',
  axe:'M5 21 17 3 M8 5l10 7m-9-7 2-3q4 1 11 7l-3 5-3-4-7-5z',
  lance:'M3 21 16 8m-3 0 7-5-3 8-4-3z'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true"><path d="'+shapes[k]+'"/></svg>';
const weapons={剣:'sword',斧:'axe',槍:'lance',魔:'magic',弓:'bow',杖:'heal'};
const pos=(i,cols,rows)=>(i%cols)*100/(cols-1)+'% '+Math.floor(i/cols)*100/(rows-1)+'%';
const sprite=i=>'--sprite:'+pos(i,4,3), face=i=>'--pos:'+pos(i,3,2);
function portrait(u,css='face'){
  const token=u.skin>5;
  return '<div class="'+css+'" style="'+(token?'background-image:none':face(u.skin))+'">'+
    (token?'<div class="token" style="'+sprite(u.skin)+'"></div>':'')+'</div>';
}
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('blue-banner-1-'+k))??d}catch{return d}};
let canSave=true;
function put(k,v){try{localStorage.setItem('blue-banner-1-'+k,JSON.stringify(v))}catch{canSave=false}}
const history=get('campaign',null);
let s=history?.state??start(),base=history?.base??structuredClone(s),undo=history?.undo??null;
let chosen=null,focus=s.units[0],cursor=focus.p,hover=null,walk=null,pending=null,danger=false,
  busy=false,risk=new Set(),speed=get('speed',matchMedia('(prefers-reduced-motion: reduce)').matches?4:1),
  sound=get('sound',true),skip=false;
const ch=()=>chapters[s.stage],save=()=>put('campaign',{state:s,base,undo});
const ready=()=>living(s).filter(u=>!u.enemy&&!u.done);
const controlled=()=>chosen&&!chosen.enemy&&!chosen.done;
const record=msg=>{s.log.unshift('T'+s.turn+'　'+msg);s.log.length=Math.min(s.log.length,60)};
const theme=$('theme');theme.volume=.38;
let synth;
function unlock(){
  if(!sound)return;
  if(theme.paused)theme.play().catch(()=>{});
  if(window.AudioContext){synth??=new AudioContext();if(synth.state==='suspended')synth.resume();}
}
function cue(from=720,to=980,d=.08,volume=.04,type='sine'){
  if(!sound||!synth)return;
  const osc=synth.createOscillator(),g=synth.createGain(),t=synth.currentTime;
  osc.type=type; osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+d);
  g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  osc.connect(g).connect(synth.destination);osc.start(t);osc.stop(t+d);
}
function settings(){
  $('help').innerHTML=icon('help');$('menu').innerHTML=icon('menu');
  $('music').innerHTML=icon(sound?'sound':'mute'); $('music').setAttribute('aria-pressed',sound);
  $('music').title=sound?'音を消す':'音を出す';
  $('speed').innerHTML=icon('speed')+' ×'+speed;
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#music'))unlock()});
$('music').onclick=()=>{sound=!sound;if(sound)unlock();else theme.pause();put('sound',sound);settings()};
$('speed').onclick=()=>{speed=speed===4?1:speed*2;put('speed',speed);settings();cue()};
settings();
let noteTimer;
function say(text,ms=2050){
  $('notice').textContent=text;$('notice').hidden=false;
  clearTimeout(noteTimer);noteTimer=setTimeout(()=>$('notice').hidden=true,ms);
}
const load=src=>{const img=new Image();img.src='assets/'+src+'.webp';return img};
const sheets=load('units'),maps=chapters.map(c=>load(c.map)),scene=load('stages');
const phaseText=()=>s.phase==='enemy'?'敵軍フェイズ':s.phase==='player'?'自軍フェイズ':s.phase==='won'?'勝利':'敗北';
const meter=(n,max)=>'<div class="meter '+(n/max<=.32?'low':'')+'"><i style="width:'+n/max*100+'%"></i></div>';
function land(){
  const p=hover??pending??cursor,[name,cost,def,eva,heal]=ground(s,p);
  $('land').innerHTML=icon('land')+'<strong>'+name+'</strong> '+(cost===Infinity?'進入不可':(cost===2?'移動2　':'')+'守備+'+def+'　回避+'+eva+(heal?'　回復'+heal:''));
}
function display(){
  $('chapter').innerHTML='<b>'+['第一章','第二章','最終章'][s.stage]+'</b>'+ch().title;
  $('phase').innerHTML='<span>'+icon('flag')+phaseText()+'</span><span class="turn">TURN <b>'+s.turn+(s.stage===1?'/5':'')+'</b></span>';
  $('phase').classList.toggle('foe',s.phase==='enemy'||s.phase==='lost');
  $('objective').innerHTML=icon('target')+'<span><b>勝利条件</b>'+ch().goal+'</span>'+icon('next');
  const u=focus;
  $('unit').innerHTML='<div class="bio">'+portrait(u,'portrait')+
    '<div class="identity"><div class="name">'+u.name+'</div><div class="job">'+u.job+'<b>Lv. '+u.lv+'</b></div>'+
    '<div class="hp">HP <b>'+u.hp+' <small>/ '+u.max+'</small></b></div>'+meter(u.hp,u.max)+'</div></div>'+
    (u.enemy?'<div class="exp">'+(u.boss?'敵将　この位置から動かない':'敵軍　行動範囲を赤で表示')+'</div>':
      '<div class="exp">EXP '+meter(u.xp,100)+' '+u.xp+' / 100</div>')+
    '<div class="equipment"><span class="equip">'+icon(weapons[u.type])+u.weapon+'</span><b>射程 '+(u.range.length>1?u.range.join('〜'):u.range[0])+'</b></div>'+
    '<div class="stats">'+[[u.type==='杖'?'回復':'攻撃',u.pow],['守備',u.def],['速さ',u.spd],['移動',u.mov]].map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div>';
  $('ready').textContent='行動可 '+ready().length+' / '+living(s).filter(v=>!v.enemy).length;
  $('roster').innerHTML=s.units.slice(0,5).map(v=>'<button class="face '+(v.id===focus.id?'current ':'')+(v.done||!v.hp?'spent':'')+'" style="'+face(v.skin)+'" data-unit="'+v.id+'" title="'+v.name+'　'+(v.hp?'HP '+v.hp+'/'+v.max+(v.done?' 行動済み':''):'撤退')+'" aria-label="'+v.name+'" '+(!v.hp||busy?'disabled':'')+'><span style="width:'+v.hp/v.max*100+'%"></span>'+(v.done||!v.hp?'<b class="check">'+(v.hp?'✓':'×')+'</b>':'')+'</button>').join('');
  $('danger').innerHTML=icon('danger')+'敵の範囲';$('danger').setAttribute('aria-pressed',danger);
  $('end').innerHTML='ターン終了'+icon('end');
  for(const id of ['danger','end','menu','objective','help'])$(id).disabled=busy;
  let hint='味方を選択して行動　青いHPバーが自軍';
  if(s.stage===1&&s.turn<=2&&!chosen)hint='第3ターンに北と東から敵の増援';
  if(chosen?.enemy)hint='赤は敵の攻撃範囲　味方を選択して行動';
  if(chosen?.done)hint='行動済み　ほかの味方を選択';
  if(controlled())hint=chosen.type==='杖'?'青マスで移動　緑枠の味方を回復':'青マスで移動　赤枠の敵を直接選んで攻撃';
  if(pending!=null)hint='行動を選択　移動先は選び直せます';
  if(danger&&!chosen)hint='赤は敵全体の攻撃範囲　味方を選択して行動';
  if(busy)hint=s.phase==='enemy'?'敵軍が行動中…':'行動中…';
  $('hint').innerHTML=icon('cursor')+hint;
  land();draw();
}
function dangerZone(units){
  const set=new Set();
  for(const u of units)for(const p of paths(s,u).stops)for(const q of reach(u,p))if(pass(s,q))set.add(q);
  return set;
}
function clear(){
  chosen=null;walk=null;pending=null;hover=null;$('command').hidden=true;
  risk=danger?dangerZone(living(s).filter(v=>v.enemy)):new Set();
}
function select(u){
  if(busy||!u.hp)return;
  clear();chosen=focus=u;cursor=u.p;
  if(u.enemy){danger=false;risk=dangerZone([u])}
  else if(!u.done){
    walk=paths(s,u);walk.options=new Map();
    for(const p of walk.stops){
      for(const v of targets(s,u,p)){
        let old=walk.options.get(v.p);
        if(old==null||walk.cost.get(p)<walk.cost.get(old))walk.options.set(v.p,p);
      }
    }
  }
  cue();display();
}
let moving=null;
function paintTile(p,fill,stroke,width=2,inset=2){
  const x=X(p)*100+inset,y=Y(p)*100+inset,n=100-2*inset;
  if(fill){ctx.fillStyle=fill;ctx.fillRect(x,y,n,n)}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.strokeRect(x,y,n,n)}
}
function bracket(p){
  ctx.save();ctx.translate(X(p)*100+50,Y(p)*100+50);
  for(const [w,color] of [[11,'#382e17'],[7,'#ffd13d'],[3,'#ffffdc']]){
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=w;
    for(let i=0;i<4;i++){ctx.moveTo(-48,-20);ctx.lineTo(-48,-48);ctx.lineTo(-20,-48);ctx.rotate(Math.PI/2)}
    ctx.stroke();
  }
  ctx.restore();
}
function token(u,x,y,ghost=false){
  ctx.save();ctx.translate(x,y);
  if(ghost)ctx.globalAlpha=.32;
  ctx.fillStyle='#06122288';ctx.beginPath();ctx.ellipse(50,79,39,11,0,0,Math.PI*2);ctx.fill();
  const spent=!u.enemy&&u.done;
  const w=sheets.naturalWidth/4,h=sheets.naturalHeight/3;
  if(spent)ctx.filter='saturate(0.27) brightness(0.78)';
  if(sheets.naturalWidth)ctx.drawImage(sheets,(u.skin%4)*w,Math.floor(u.skin/4)*h,w,h,0,-3,100,91);
  ctx.filter='none';
  ctx.fillStyle='#081427';ctx.fillRect(9,84,82,14);ctx.fillStyle='#364358';ctx.fillRect(12,87,76,8);
  ctx.fillStyle=u.enemy?'#ff3945':spent?'#729cbf':'#219bff';ctx.fillRect(12,87,76*u.hp/u.max,8);
  ctx.fillStyle=u.enemy?'#ff9995':'#8de8ff';ctx.fillRect(12,87,76*u.hp/u.max,3);
  if(u.boss){
    ctx.translate(14,7);ctx.fillStyle='#ffdf45';ctx.strokeStyle='#41200a';ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(-14,10);ctx.lineTo(-18,-9);ctx.lineTo(-7,-3);ctx.lineTo(0,-15);ctx.lineTo(7,-3);ctx.lineTo(18,-9);ctx.lineTo(14,10);ctx.closePath();ctx.stroke();ctx.fill();
  }
  if(spent){ctx.fillStyle='#071624';ctx.beginPath();ctx.arc(80,17,15,0,7);ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(72,17);ctx.lineTo(78,23);ctx.lineTo(88,11);ctx.stroke()}
  ctx.restore();
}
function draw(){
  const bg=maps[s.stage];
  if(!bg.naturalWidth)return;
  ctx.drawImage(bg,0,0,map.width,map.height);
  ctx.beginPath();
  for(let i=1;i<W;i++){ctx.moveTo(i*100,0);ctx.lineTo(i*100,1000)}
  for(let i=1;i<H;i++){ctx.moveTo(0,i*100);ctx.lineTo(1500,i*100)}
  ctx.lineWidth=2.4;ctx.strokeStyle='#16213253';ctx.stroke();ctx.translate(2,2);ctx.lineWidth=1.4;ctx.strokeStyle='#fffffc55';ctx.stroke();ctx.translate(-2,-2);
  if(s.stage===1)paintTile(War.tower,'#68f9ff45','#fff0a0',6,4);
  for(const q of risk)paintTile(q,'#cd213e69','#fb475b9c');
  if(walk){
    for(const p of walk.stops)paintTile(p,'#005eff72','#64e5ffbf');
    const r=walk.options;
    for(const [q,p] of r)if(pending==null||targets(s,chosen,pending).some(v=>v.p===q)){
      const heal=chosen.type==='杖';
      paintTile(q,heal?'#29efad59':'#e53242a8',heal?'#5dffb0':'#ffb59d',6,3);
    }
    const dest=pending??r.get(hover)??hover;
    if(walk.stops.includes(dest)&&dest!==chosen.p){
      const points=[chosen.p,...walk.route(dest)];
      for(const [w,c] of [[13,'#333246'],[7,'#fff1ad']]){
        ctx.beginPath();ctx.lineJoin='round';ctx.lineCap='round';
        for(const p of points)ctx.lineTo(X(p)*100+50,Y(p)*100+50);
        ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();
      }
    }
  }
  if(hover!=null&&!busy)paintTile(hover,'#ffffff24','#fffff2cf',4,3);
  for(const u of living(s)){
    if(moving?.id===u.id)continue;
    token(u,X(u.p)*100,Y(u.p)*100,u===chosen&&pending!=null&&pending!==u.p);
  }
  if(moving)token(s.units[moving.id],moving.x,moving.y);
  if(pending!=null&&pending!==chosen.p)token(chosen,X(pending)*100,Y(pending)*100);
  if(!busy)bracket(pending??cursor);
}
const modal=$('modal'),content=$('content');
let modalButtons=[],dismiss=null;
const btn=(label,run,cls='')=>({label,run,cls});
function popup(title,body,buttons,back=()=>{},list=false){
  $('notice').hidden=true;
  modalButtons=buttons;dismiss=back;
  content.innerHTML='<h2>'+title+'</h2>'+body+'<div class="'+(list?'list':'actions')+'">'+buttons.map((b,i)=>'<button data-choice="'+i+'" class="'+b.cls+'">'+b.label+'</button>').join('')+'</div>';
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  (list?content.querySelector('button'):content.querySelector('.major')??content.querySelector('button'))?.focus({preventScroll:true});
}
function leave(i){
  const fn=i==null?dismiss:modalButtons[i].run;
  if(!fn)return;
  modal.close();fn();
}
content.onclick=e=>{const b=e.target.closest('[data-choice]');if(b)leave(+b.dataset.choice)};
modal.oncancel=e=>{e.preventDefault();leave()};
modal.onclick=e=>{if(e.target===modal)leave()};
const closeBtn=()=>btn('閉じる',()=>{});
function ask(title,text,label,yes,back=()=>{}){
  popup(title,'<p>'+text+'</p>',[btn('戻る',back),btn(label,yes,'major')],back);
}
function preview(v,p){
  const u=chosen,seq=forecast(s,u,p,v),heal=u.type==='杖';
  if(!seq.length)return;
  const hit=seq[0],foe=seq.find(h=>h.id===v.id);
  const pair=(a,label,b)=>'<strong>'+a+'</strong><span>'+label+'</span><strong class="'+(heal?'heal':'right')+'">'+b+'</strong>';
  const amount=h=>h?h.damage+(seq.filter(x=>x.id===h.id).length>1?' × 2':''):'―';
  const predicted=new Map([[u.id,u.hp],[v.id,v.hp]]);
  const executed=[];
  for(const h of seq){
    if(!predicted.get(h.id)||!predicted.get(h.other))break;
    predicted.set(h.other,Math.max(0,predicted.get(h.other)-h.damage));executed.push(h);
  }
  const hpAfter=unit=>predicted.get(unit.id);
  const route=walk.route(p),steps=[];
  let previous=u.p;
  for(const q of route){
    const arrow=({'1':'→','-1':'←','15':'↓','-15':'↑'})[q-previous];
    if(steps.at(-1)?.arrow===arrow)steps.at(-1).count++;
    else steps.push({arrow,count:1});
    previous=q;
  }
  const pathLabel=steps.length?'移動　'+steps.map(a=>a.arrow+a.count).join(' '):'その場で'+(heal?'回復':'攻撃');
  const edge=hit.edge>0?'相性有利':hit.edge<0?'相性不利':'';
  const side=heal?'回復':'攻撃';
  let html='<div class="pathlabel">'+pathLabel+'</div><div class="forecast">'+portrait(u)+'<b class="vs">'+(heal?'＋':'VS')+'</b>'+portrait(v)+
    pair(u.name,'',v.name)+pair(u.weapon,'装備',v.weapon)+
    pair(ground(s,p)[0],'地形',ground(s,v.p)[0]);
  if(heal)html+=pair(u.hp,'HP',v.hp+' → '+(v.hp+hit.damage));
  else html+=pair(u.hp+' → '+hpAfter(u),'予測HP',v.hp+' → '+hpAfter(v))+
    pair(amount(hit),'ダメージ',amount(foe))+pair(hit.hit+'%','命中',foe?foe.hit+'%':'―')+
    pair(hit.crit+'%','必殺',foe?foe.crit+'%':'―');
  html+='</div><div class="summary">'+(heal?v.name+'のHPを'+hit.damage+'回復':
    (edge?edge+'　':'')+(foe?(executed.includes(foe)?'反撃あり':'空振り時に反撃'):'反撃なし')+(executed.length>1&&executed.at(-1)===hit?'　自軍追撃':executed.length===3?'　敵軍追撃':''))+'</div>';
  if(!heal)html+='<p style="font-size:.8em;color:#cbd7e8;margin-top:6px">全弾命中・必殺なしの目安です。HPが0になった時点で戦闘終了。</p>';
  const back=()=>{hover=null;draw();land()};
  popup(heal?'回復予測':'戦闘予測',html,[btn('戻る',back),btn(icon(weapons[u.type])+side+'する',()=>perform(u,p,'battle',v),'major')],back);
}
function direction(p,q){
  const dx=X(q)-X(p),dy=Y(q)-Y(p);
  return (dx?(dx>0?'→':'←')+Math.abs(dx):'')+(dy?(dy>0?'↓':'↑')+Math.abs(dy):'');
}
let commands=[];
function command(p){
  pending=p;hover=null;
  const u=chosen,heal=u.type==='杖',list=targets(s,u,p),friends=refreshable(s,u,p);
  commands=list.map(v=>btn(icon(weapons[u.type])+(heal?'回復 ':'攻撃 ')+v.name+'　HP '+v.hp+' '+direction(p,v.p),()=>preview(v,p),'major'));
  if(u.potions&&u.hp<u.max)commands.push(btn(icon('potion')+'傷薬　+'+Math.min(12,u.max-u.hp),()=>perform(u,p,'potion')));
  if(u.skin===0&&s.flag)commands.push(btn(icon('flag')+'再起の旗',()=>{
    if(!friends.length){say('2マス以内に行動済みの仲間が必要です');return}
    ask('再起の旗',friends.map(v=>v.name).join('・')+' が再び行動できます。この章で使えるのは一度です。','旗を掲げる',()=>perform(u,p,'flag'));
  }));
  commands.push(btn(icon('wait')+'待機',()=>perform(u,p,'wait')),btn(icon('back')+'移動を戻す',cancel));
  const pane=$('command');
  pane.style.visibility='hidden';
  pane.innerHTML=commands.map((v,i)=>'<button data-act="'+i+'" class="'+v.cls+'">'+v.label+'</button>').join('');
  pane.hidden=false;
  const step=map.clientWidth/W;
  pane.style.left=Math.max(4,Math.min((X(p)>7?(X(p)-.15)*step-pane.offsetWidth:(X(p)+1.2)*step)+5,map.clientWidth-pane.offsetWidth+5))+'px';
  pane.style.top=Math.max(4,Math.min((Y(p)+.5)*step-pane.offsetHeight/2,map.clientHeight-pane.offsetHeight+3))+'px';
  pane.style.visibility='';
  if(pane.offsetHeight>map.clientHeight||pane.offsetWidth>map.clientWidth*.52){
    pane.hidden=true;popup('行動を選択','',commands,cancel,true);
  }
  display();cue();
}
$('command').onclick=e=>{const b=e.target.closest('button');if(b)commands[+b.dataset.act].run()};
function cancel(){
  if(busy)return;
  if(modal.open){leave();return}
  if(pending!=null){pending=null;cursor=chosen.p;$('command').hidden=true;hover=null}
  else clear();
  display();cue(440,285);
}
function clickCell(p){
  if(busy||modal.open)return;
  const u=at(s,p);
  if(controlled()){
    if(pending!=null&&targets(s,chosen,pending).includes(u)){preview(u,pending);return}
    if(pending==null&&walk.options.has(p)){preview(u,walk.options.get(p));return}
    if(walk.stops.includes(p)){command(p);return}
    if(u?.enemy){say(pending==null?'この敵には届きません。青いマスで移動できます':'指定した位置からは届きません。移動先を選び直せます');return}
    if(!u){hover=p;land();say(pass(s,p)?'移動範囲の外です':ground(s,p)[0]+'には進めません');return}
  }
  if(u)select(u);else{clear();cursor=p;display()}
}
function cell(e){
  const r=map.getBoundingClientRect();
  return key(Math.max(0,Math.min(W-1,Math.floor((e.clientX-r.left)/r.width*W))),
    Math.max(0,Math.min(H-1,Math.floor((e.clientY-r.top)/r.height*H))));
}
map.onclick=e=>clickCell(cell(e));
map.onpointermove=e=>{
  if(busy||e.pointerType==='touch')return;
  const p=cell(e);if(p===hover)return;
  hover=p;draw();land();
};
map.onpointerleave=()=>{hover=null;draw();land()};
map.oncontextmenu=e=>{e.preventDefault();cancel()};
$('roster').onclick=e=>{const b=e.target.closest('button');if(b)select(s.units[+b.dataset.unit])};
$('danger').onclick=()=>{
  danger=!danger;clear();display();cue();
  if(danger)say('赤いマスは敵が移動して攻撃できる範囲です');
};
$('end').onclick=()=>{
  const n=ready().length;
  if(n)ask('ターン終了','あと'+n+'人が行動できます。残りの部隊を待機させますか？','ターン終了',endTurn);
  else endTurn();
};
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const k=e.key.toLowerCase();
  if(e.repeat&&!k.startsWith('arrow')){e.preventDefault();return}
  if(k==='x'||k==='escape'){
    e.preventDefault();cancel();return;
  }
  if(modal.open){
    if(k.startsWith('arrow')&&content.querySelector('.list')){
      e.preventDefault();const bs=[...content.querySelectorAll('button')],i=bs.indexOf(document.activeElement);
      bs[(i+(['arrowup','arrowleft'].includes(k)?-1:1)+bs.length)%bs.length].focus();return;
    }
    if(k==='z'){e.preventDefault();(content.contains(document.activeElement)?document.activeElement:content.querySelector('button')).click()}
    return;
  }
  if(busy){if(['z',' ','enter'].includes(k))skip=true;return}
  if(e.target.closest?.('button')&&['enter',' '].includes(k))return;
  if(!['arrowup','arrowdown','arrowright','arrowleft','z','enter',' ','q','e','d','t'].includes(k))return;
  e.preventDefault();unlock();
  if(k==='t'){$('end').click();return}
  if(k==='d'){$('danger').click();return}
  if(k==='q'||k==='e'){
    const list=ready(),i=list.indexOf(chosen);if(list.length)select(list[(i+(k==='e'?1:-1)+list.length)%list.length]);return;
  }
  if(pending!=null){
    const buttons=[...$('command').querySelectorAll('button')],i=buttons.indexOf(document.activeElement);
    if(k.startsWith('arrow'))buttons[(i<0?0:(i+(['arrowup','arrowleft'].includes(k)?-1:1)+buttons.length)%buttons.length)].focus();
    else buttons[Math.max(0,i)].click();
    return;
  }
  if(k.startsWith('arrow')){
    const p=cursor+({arrowup:-W,arrowdown:W,arrowleft:-1,arrowright:1})[k];
    if(p>=0&&p<W*H&&dist(cursor,p)===1){cursor=hover=p;land();draw();cue(500,600,.04,.02)}
  }else clickCell(cursor);
});
window.addEventListener('resize',()=>{if(pending!=null&&!modal.open)command(pending)});
const sleep=ms=>new Promise(r=>setTimeout(r,skip?0:ms/speed));
function travel(u,p){
  const route=paths(s,u).route(p);
  if(!route.length)return Promise.resolve();
  const track=[u.p,...route],begin=performance.now();
  return new Promise(resolve=>{
    function tick(t){
      const f=(t-begin)/107*speed,i=Math.floor(f);
      if(i>=route.length||skip||document.hidden){moving=null;resolve();return}
      const a=track[i],b=track[i+1],d=f-i;
      moving={id:u.id,x:(X(a)+(X(b)-X(a))*d)*100,y:(Y(a)+(Y(b)-Y(a))*d)*100-Math.sin(d*Math.PI)*8};
      draw();requestAnimationFrame(tick);
    }
    tick(begin);
  });
}
async function banner(msg,duration=730,enemy=false){
  const el=$('banner');el.classList.toggle('enemy',enemy);el.textContent=msg;el.hidden=false;
  cue(enemy?300:480,enemy?155:800,.32,.07,'triangle');
  await sleep(duration);el.hidden=true;
}
const duel=$('duel');
duel.onclick=()=>{skip=true};
async function replay(before,res){
  const first=before[0].enemy?before[1]:before[0],last=before[0].enemy?before[0]:before[1];
  const healing=!!res.events[0].heal;
  const bar=(a,i)=>'<section id="side'+i+'"><div class="row"><b>'+a.name+'</b><b class="val">'+a.hp+' / '+a.max+'</b></div>'+meter(a.hp,a.max)+'</section>';
  const actor=(a,i)=>'<div class="actor '+(i?'other':'')+'" style="'+sprite(a.skin)+(i&&healing?';scale:-1 1':'')+'"></div>';
  duel.innerHTML='<div class="battlebar" '+(healing?'style="background:#123e61"':'')+'>'+bar(first,0)+bar(last,1)+'</div>'+
    '<div class="arena" style="--bg:'+s.stage*50+'%">'+actor(first,0)+actor(last,1)+'</div>'+
    '<div class="battletext"><span>'+before[0].name+'　'+before[0].weapon+'</span><small>タップで省略</small></div>';
  duel.hidden=false;
  const [left,right]=duel.querySelectorAll('.actor'),text=duel.querySelector('.battletext span'),arena=duel.querySelector('.arena');
  await sleep(270);
  for(const e of res.events){
    const i=e.id===first.id?0:1,a=i?last:first,b=i?first:last;
    const el=i?right:left,target=i?left:right,side=$('side'+(1-i)),ranged=dist(a.p,b.p)>1||healing||a.type==='魔';
    const msg=e.miss?'回避':(e.critical?'必殺！ ':'')+(healing?'+':'−')+e.amount;
    record(a.name+' → '+b.name+'　'+msg+(e.hp===0?'　'+(b.enemy?'撃破':'撤退'):''));
    if(skip)continue;
    const dx=i?-1:1;
    text.textContent=a.name+'　'+a.weapon;
    el.animate([{transform:'translateX(0)'},{transform:'translateX('+(-18*dx)+'%)',offset:.14},{transform:'translateX('+((ranged?25:228)*dx)+'%)',offset:.43},{transform:'translateX('+((ranged?20:214)*dx)+'%)',offset:.57},{transform:'none'}],{duration:570/speed,easing:'ease-in-out'});
    if(ranged){
      const bolt=document.createElement('div');
      bolt.style.cssText='position:absolute;top:54%;left:'+(i?'78%':'21%')+';width:3%;aspect-ratio:1;border-radius:50%;background:white;box-shadow:0 0 1em .4em '+(healing?'#12eb91':'#ffa323');
      arena.appendChild(bolt);
      bolt.animate([{left:i?'78%':'21%'},{left:i?'21%':'78%'}],{duration:270/speed}).onfinish=()=>bolt.remove();
    }
    await sleep(268);
    cue(e.miss?450:healing?540:240,e.miss?220:healing?1400:48,.18,.075,healing?'sine':'triangle');
    target.animate(e.miss?[{transform:'none'},{transform:'translateX('+dx*37+'%)'},{transform:'none'}]:[{filter:'brightness(5)',translate:'0 -6%'},{filter:'none',translate:'0 0'}],{duration:230/speed});
    const pop=document.createElement('b');pop.className='damage';pop.textContent=msg;pop.style.left=i?'22%':'78%';arena.appendChild(pop);
    pop.animate([{bottom:'35%'},{bottom:'57%'},{bottom:'50%'}],{duration:350/speed,fill:'forwards'});
    text.textContent=b.name+'　'+msg+(e.hp?'':b.enemy?'　撃破':'　撤退');
    side.querySelector('i').style.width=e.hp/b.max*100+'%';
    side.querySelector('.val').textContent=e.hp+' / '+b.max;
    if(!e.hp)target.animate([{opacity:1},{opacity:0}],{duration:350/speed,fill:'forwards'});
    await sleep(470);pop.remove();
  }
  if(res.xp&&!skip){text.textContent=s.units[res.hero].name+'　EXP +'+res.xp;await sleep(370)}
  duel.hidden=true;skip=false;
  if(res.level){record(res.level);await banner(res.level,1350)}
}
async function execute(u,p,kind,b){
  busy=true;skip=false;clear();risk.clear();focus=u;display();
  await travel(u,p);
  const before=b?[{...u,p},{...b}]:null;
  const result=act(s,u,p,kind,b);
  if(!result)throw Error('不正な行動 '+kind);
  if(kind==='battle')await replay(before,result);
  else if(kind==='flag'){record('再起の旗を使用');await banner('再起の旗　仲間が再行動',920)}
  else if(kind==='potion'){cue(630,1400,.25);record(u.name+' が傷薬を使用');say(u.name+'　HP '+u.hp+' / '+u.max)}
  else cue(380,220);
  draw();
}
async function perform(u,p,kind,b){
  if(busy)return;
  undo=structuredClone(s);
  await execute(u,p,kind,b);
  busy=false;
  if(s.phase!=='player'){finish();return}
  save();
  if(!ready().length){await endTurn();return}
  clear();focus=ready()[0];cursor=focus.p;display();
}
async function endTurn(){
  if(busy)return;
  busy=true;clear();risk.clear();undo=null;save();
  beginEnemy(s);display();await banner('敵軍フェイズ',770,true);
  for(const u of living(s).filter(v=>v.enemy)){
    if(s.phase!=='enemy')break;
    const action=plan(s,u);
    if(action.kind==='wait'&&action.p===u.p){u.done=true;continue}
    await execute(u,action.p,action.kind,action.b);
    await sleep(140);
  }
  if(s.phase==='enemy')nextTurn(s);
  if(s.phase!=='player'){finish();return}
  focus=s.units[0];cursor=focus.p;clear();display();
  await banner(s.stage===1&&s.turn===3?'北と東に敵の増援！':'自軍フェイズ　'+s.turn+'ターン',870);
  busy=false;save();display();
}
function begin(state,story=false){
  s=state;danger=false;busy=false;undo=null;
  clear();focus=ready()[0]??s.units[0];cursor=focus.p;display();save();
  if(story)briefing();
}
function restart(){begin(structuredClone(base))}
function rewind(){if(undo)begin(undo)}
function nextChapter(){
  const entry=start(s.stage+1,s);
  base=structuredClone(entry);begin(entry,true);
}
const panorama=()=>'<div class="sky" style="--bg:'+s.stage*50+'%"></div>';
function finish(){
  busy=false;clear();focus=s.units[0];display();save();
  const won=s.phase==='won',last=s.stage===2;
  if(won){
    const title=last?'終幕　蒼旗のリュカ':'戦闘勝利';
    popup(title,panorama()+'<p>'+ch().win+'</p><div class="summary">'+ch().title+'　'+s.turn+'ターン　累計撃破 '+s.kills+'</div>',
      last?[btn('戦いの記録',()=>logs(finish)),btn('最初から遊ぶ',newGame,'major')]:
        [btn('戦いの記録',()=>logs(finish)),btn('次の章へ　'+ch().title+' ›',nextChapter,'major')],null);
  }else{
    popup('敗北','<p>'+(!s.units[0].hp?'リュカが撤退し、隊は散り散りになった。':'敵が見張り塔の狼煙を上げ、峠を塞いだ。')+'</p><h3>作戦のヒント</h3><p>'+ch().tip+'</p>',
      [btn('この章をやり直す',restart,'major'),...(undo?[btn('直前の行動を戻す',rewind)]:[])],null);
  }
}
function newGame(){ask('最初から遊ぶ','現在の進行を消去し、第一章から始めます。','最初から遊ぶ',()=>{base=start();restart();briefing()},s.phase==='won'?finish:menu)}
function briefing(){
  popup(ch().title,panorama()+'<p>'+ch().story+'</p><h3>勝利条件　'+ch().goal+'</h3><p>敗北条件　'+ch().loss+'</p><h3>作戦のヒント</h3><p>'+ch().tip+'</p>',[btn('戦場へ',()=>{},'major')]);
}
function help(){
  popup('遊び方','<div class="help"><h3>1　味方を選ぶ</h3><p>青いHPバーの味方か顔絵を選択。青いマスが移動範囲です。移動先か自分の足元を選ぶと、待機・傷薬などの行動を選べます。</p>'+
  '<h3>2　攻撃と回復</h3><p>赤枠の敵を直接選ぶと、最小の移動コストで攻撃できる位置を提案します。移動先を先に選んでも構いません。セラは緑枠の仲間のHPを回復。傷薬は各自1章に1回、HPを12回復します。</p>'+
  '<h3>3　武器相性と地形</h3><p>剣は斧に、斧は槍に、槍は剣に有利（攻撃±2、命中±15）。射程内なら反撃し、速さの差が4以上で速い側が追撃。必殺は2倍。森は移動2、守備+1、回避+20。村・砦・塔では自軍のターン開始時にHPが5回復します。</p>'+
  '<h3>4　再起の旗とターン終了</h3><p>リュカは各章1回、移動先から2マス以内の行動済みの仲間全員を再行動させられます。全員が動くと自動で敵の番に。リュカの撤退で敗北。他の仲間は次章で復帰します。</p>'+
  '<h3>操作</h3><p class="key">方向キーで移動、Zで決定、X・右クリックで戻る、Q / Eで味方切替、Dで敵範囲、Tでターン終了。戦闘中はタップかZで演出を省略。</p></div>',[closeBtn()]);
}
function logs(back){
  popup('戦いの記録','<ul class="log"></ul>',[btn('戻る',back)],back);
  const log=content.querySelector('ul');
  for(const msg of s.log.length?s.log:['この章の戦闘記録はまだありません。']){
    const li=document.createElement('li');li.textContent=msg;log.appendChild(li);
  }
}
function menu(){
  const buttons=[btn(icon('flag')+'作戦と物語',briefing),btn(icon('log')+'戦いの記録',()=>logs(menu))];
  if(undo)buttons.push(btn(icon('back')+'直前の行動を戻す',rewind));
  buttons.push(btn('この章をやり直す',()=>ask('章のやり直し','この章の最初の状態に戻ります。','やり直す',restart,menu)));
  if(s.stage>0)buttons.push(btn('最初から遊ぶ',newGame));
  buttons.push(btn('戦場に戻る',()=>{},'major'));
  popup('メニュー','<p style="margin-bottom:1em">'+(canSave?'自軍の行動ごとにこのブラウザに自動保存します。敵の行動中に閉じると、その直前から再開します。':'ブラウザの保存領域が使えません。ページを閉じると進行が失われます。')+'</p>',buttons,()=>{},true);
}
$('menu').onclick=menu;$('objective').onclick=briefing;$('help').onclick=help;
for(const img of [...maps,sheets,scene]){img.onload=draw;img.onerror=()=>say('画像が読み込めません。assets フォルダをご確認ください。',8000)}
if(s.phase==='lost'||s.phase==='won')finish();
else if(!ready().length)endTurn();
else{focus=ready()[0];cursor=focus.p;display();save()}
})();
