// All positions are row-major cell numbers. This module has no DOM or timer dependencies.
const War = (() => {
  const W=15, H=10, key=(x,y)=>y*W+x, X=p=>p%W, Y=p=>Math.floor(p/W);
  const dist=(a,b)=>Math.abs(X(a)-X(b))+Math.abs(Y(a)-Y(b));
  const neighbors=p=>[p-1,p+1,p-W,p+W].filter(q=>q>=0 && q<W*H && dist(p,q)===1);
  // name, move cost, defense, evasion, healing at start of turn
  const grounds={
    '.':['平地',1,0,0,0], r:['街道',1,0,0,0], f:['森',2,1,20,0],
    m:['山岳',Infinity,0,0,0], w:['川',Infinity,0,0,0], b:['橋',1,0,0,0],
    v:['村',1,1,10,5], c:['砦',1,2,10,5], t:['見張り塔',1,2,15,5],
    s:['雪原',1,0,0,0], h:['城壁',Infinity,0,0,0]
  };
  const chapters=[
    {
      title:'双橋の砦', map:'bridges', goal:'敵将ガルドを撃破', loss:'リュカの撤退',
      story:'春。王都を奪った将軍ヴァルクは、国境の村から種籾まで取り上げた。村の守備隊長リュカは、荷馬車がまだ川向こうの砦にあると知り、青い隊旗を掲げて村を出る。',
      tip:'砦の前にいる金の冠が目印のガルドを倒そう。斧にはリュカの剣が有利。森で敵を迎え撃つと、攻撃をかわしやすい。',
      win:'砦の荷車から、一袋ずつ種籾を降ろした。袋の口を結び直すリュカに、オルドが小さな青い布を差し出した。隊旗と同じ色だ。「今度はうちの畑で穫れた米を、隣の村にも届けてくれってさ」',
      terrain:[
        'mmmmmffw.ffm...', 'fffffm.w.ff.hch','ffvv..rbrrrrrrm',
        'f.r.rrfw.ff...f','...rrffw.f...m.', '.f.rf..w....ff.',
        '...r.f.w.....mf', 'rrrrrrrb.......', 'm......w....fff', 'f....ffw.mffmmf'
      ],
      start:[[3,7],[3,5],[1,6],[1,8],[2,9]],
      // sprite, x, y, alarm turn (0 = stays put), optional boss name
      foes:[[8,6,7,1],[6,5,2,2],[7,9,6,3],[9,9,2,3],[8,11,4,4],[6,12,7,5],[11,13,2,0,'ガルド']]
    },{
      title:'秋空の狼煙', map:'autumn',goal:'見張り塔を5ターン守る', loss:'敵の塔到達・リュカの撤退',
      story:'秋。村で穫れた米を積んだ荷車が峠を越えている。幌には、春にもらった青い布が結んである。ヴァルクの別働隊が中央の見張り塔から狼煙を上げれば、本隊が峠を塞ぐ。最後の荷車が通り切るまで塔を守れ。',
      tip:'敵の全滅でも勝利。青旗の塔に敵が1人でも到達すると敗北。塔には味方を置ける。第3ターンの開始時に北と東から増援が到着する。',
      win:'峠の向こうで、最後の荷車が鐘を三度鳴らした。見張り塔の上でフィナが弓を下ろす。「あの荷車、空になったら人を乗せて戻ってくるって。王都を取り返しに行くなら手を貸すってさ」',
      terrain:[
        'mmmmf.fr.m...ff','mmmmm..r..ff.ff','mmf....rff...f.',
        'mf..f..r...f..f','f......t.......','rrrrrrrrrrrrrrr',
        'f...f..r..f..mm','fvv....r..m.mmm','vvv..ffr...mmmm','..f....rffmmmmm'
      ],
      start:[[7,5],[7,3],[6,4],[6,6],[8,4]],
      foes:[[9,0,5,1],[6,7,0,1],[10,8,0,1],[7,14,4,1],[8,13,5,1],[8,7,9,1],[6,4,8,1],[9,1,3,1]],
      reinforcements:[[9,7,0,1],[8,14,5,1],[10,13,3,1]]
    },{
      title:'雪明かりの王都', map:'snow',goal:'将軍ヴァルクを撃破', loss:'リュカの撤退',
      story:'冬。峠を越えた穀物を各地に届け、青旗の隊は王都へ着いた。将軍ヴァルクは最後の兵を南門に集めた。門の内では市民が閂を外そうと待っている。',
      tip:'南門で待つヴァルクは守備が高い。魔法は守備を半分として計算する。射程2の攻撃で削り、再起の旗を使って畳みかけよう。',
      win:'ヴァルクが膝をついた。門の内側で、閂が外れる音がした。\n\n翌春、王都の広場で種の市が開かれた。リュカの店先には、小さな青い旗。「去年貸した種籾を返しに来たんだ」と、見覚えのある荷車が列をなした。',
      terrain:[
        'fvffhhhhhhhhfff','vvvshhhhhhhhsff','mssfshhchhhsfsm',
        'mmssfssrsssfssm','mmhhhhhrshhhhhm','mmsssssrssssssm',
        'msfssssrsssfssm','fsssssfrssssffm',
        'fffssssrssfsfff','ffsfsssrssssfff'
      ],
      start:[[7,8],[6,7],[5,8],[7,9],[9,8]],
      foes:[[8,4,6,1],[9,9,6,1],[7,7,5,2],[6,2,5,3],[10,12,5,3],[6,7,3,4],[9,5,3,5],[7,9,3,5],[10,11,2,6],[5,7,2,0,'ヴァルク']]
    }
  ];
  // name, class, weapon, type, HP, might, defense, speed, movement, range, accuracy
  const specs=[
    ['リュカ','剣士隊長','蒼鋼の剣','剣',26,12,5,10,5,[1],96],
    ['オルド','重装騎士','鋼の槍','槍',32,13,9,5,4,[1],91],
    ['フィナ','狩人','楡の長弓','弓',22,12,3,9,5,[2,3],93],
    ['セラ','修道士','癒しの杖','杖',21,13,3,7,5,[1,2],100],
    ['ナギ','魔道士','雷光の書','魔',21,11,3,8,5,[1,2],94],
    ['ヴァルク','将軍','黒鉄の斧','斧',42,15,8,8,0,[1],95],
    ['槍兵','王都軍','鉄の槍','槍',20,10,5,5,4,[1],88],
    ['弓兵','王都軍','短弓','弓',16,10,2,7,4,[2],90],
    ['斧兵','王都軍','戦斧','斧',20,12,3,5,4,[1],82],
    ['剣兵','王都軍','鉄の剣','剣',18,10,4,8,5,[1],90],
    ['魔術兵','王都軍','火炎の書','魔',16,10,2,6,4,[1,2],90],
    ['ガルド','砦の守将','大斧','斧',32,14,6,6,0,[1],88]
  ];
  function create(skin,p,stage=0,alarm=1,boss=''){
    const [name,job,weapon,type,max,pow,def,spd,mov,range,acc]=specs[skin];
    const gain=skin>=6 ? stage : 0;
    return {skin,p,name,job,weapon,type,max:max+gain*2,hp:max+gain*2,pow:pow+gain,
      def:def+Math.floor(gain/2),spd:spd+Math.floor(gain/2),mov,range,acc,
      lv:boss?stage+3:gain+1,xp:0,potions:1,enemy:skin>=5,done:false,alarm,boss:!!boss};
  }
  function deploy(s,list){
    for(const [skin,x,y,alarm,boss] of list){
      let p=key(x,y);
      if(at(s,p)) p=Array.from({length:W*H},(_,i)=>i).filter(q=>!at(s,q)&&pass(s,q))
        .sort((a,b)=>dist(p,a)-dist(p,b))[0];
      s.units.push({...create(skin,p,s.stage,alarm,boss),id:s.units.length});
    }
  }
  function start(stage=0,prev=null,seed=Date.now()>>>0){
    const ch=chapters[stage];
    const units=ch.start.map(([x,y],i)=>{
      const u=prev?{...prev.units[i]}:create(i);
      return {...u,id:i,hp:u.max,p:key(x,y),done:false,potions:1};
    });
    const s={stage,units,seed,phase:'player',turn:1,flag:true,log:[],kills:prev?.kills||0};
    deploy(s,ch.foes);
    return s;
  }
  const living=s=>s.units.filter(u=>u.hp>0);
  const at=(s,p)=>s.units.find(u=>u.hp>0&&u.p===p);
  const tile=(s,p)=>chapters[s.stage].terrain[Y(p)]?.[X(p)];
  const ground=(s,p)=>grounds[tile(s,p)];
  const pass=(s,p)=>Number.isFinite(ground(s,p)?.[1]);
  // Dijkstra also provides costs to distant destinations for enemy pathfinding.
  function paths(s,u,limit=u.mov){
    const cost=new Map([[u.p,0]]),parent=new Map(),open=[u.p];
    while(open.length){
      open.sort((a,b)=>cost.get(b)-cost.get(a));
      const p=open.pop();
      for(const q of neighbors(p)){
        const n=cost.get(p)+ground(s,q)[1], other=at(s,q);
        if(!Number.isFinite(n)||n>limit||n>=(cost.get(q)??Infinity)||other&&other.enemy!==u.enemy)continue;
        cost.set(q,n); parent.set(q,p);open.push(q);
      }
    }
    const stops=[...cost.keys()].filter(p=>p===u.p||!at(s,p));
    function route(p){
      const res=[];
      for(;parent.has(p);p=parent.get(p))res.unshift(p);
      return res;
    }
    return {stops,cost,route};
  }
  function reach(u,p){
    const cells=[];
    for(let q=0;q<W*H;q++)if(u.range.includes(dist(q,p)))cells.push(q);
    return cells;
  }
  function targets(s,u,p){
    return living(s).filter(v=>v!==u && u.range.includes(dist(v.p,p)) &&
      (u.type==='杖'? v.enemy===u.enemy&&v.hp<v.max : u.enemy!==v.enemy));
  }
  const advantage={剣:'斧',斧:'槍',槍:'剣'};
  function strike(s,a,b,destination){
    const edge=advantage[a.type]===b.type?1:advantage[b.type]===a.type?-1:0;
    const [, ,bonus,evasion]=ground(s,destination);
    const armor=(a.type==='魔'?Math.floor(b.def/2):b.def)+bonus;
    return {id:a.id,other:b.id,edge,damage:Math.max(0,a.pow+edge*2-armor),
      hit:Math.min(100,Math.max(15,a.acc+edge*15+(a.spd-b.spd)*2-evasion)),
      crit:Math.max(0,Math.min(20,3+a.spd-b.spd))};
  }
  function forecast(s,a,p,b){
    if(!targets(s,a,p).includes(b))return [];
    if(a.type==='杖')return [{id:a.id,other:b.id,damage:Math.min(a.pow,b.max-b.hp),heal:true,hit:100,crit:0}];
    const first=strike(s,a,b,b.p),seq=[first];
    const counter=b.type!=='杖'&&b.range.includes(dist(p,b.p))?strike(s,b,a,p):null;
    if(counter)seq.push(counter);
    if(a.spd-b.spd>=4)seq.push(first);
    else if(counter&&b.spd-a.spd>=4)seq.push(counter);
    return seq;
  }
  function rand(s){
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
    return s.seed/4294967296*100;
  }
  function gain(u,n){
    if(u.enemy||u.hp<=0)return '';
    u.xp+=n;
    if(u.xp<100)return '';
    u.xp-=100;u.lv++;u.hp+=2;u.max+=2;u.pow++;
    if(u.lv%2===0)u.def++;else u.spd++;
    return u.name+' Lv.'+u.lv+'　HP +2　'+(u.type==='杖'?'回復':'攻撃')+' +1　'+(u.lv%2===0?'守備':'速さ')+' +1';
  }
  function refreshable(s,u,p){
    return !s.flag||u.skin!==0?[]:living(s).filter(v=>!v.enemy&&v.done&&v!==u&&dist(v.p,p)<=2);
  }
  // Only legal actions mutate the position. Renderers replay events separately.
  function act(s,u,p,kind,b){
    const res={events:[],level:'',xp:0};
    if(!u||u.done||u.hp<=0||s.phase!==(u.enemy?'enemy':'player')||!paths(s,u).stops.includes(p))return null;
    if(!['wait','battle','potion','flag'].includes(kind))return null;
    if(kind==='potion'&&(!u.potions||u.hp===u.max))return null;
    const friends=refreshable(s,u,p);
    if(kind==='flag'&&!friends.length)return null;
    const seq=kind==='battle'?forecast(s,u,p,b):[];
    if(kind==='battle'&&!seq.length)return null;
    u.p=p;u.done=true;
    if(kind==='potion'){u.potions--;u.hp=Math.min(u.max,u.hp+12);}
    if(kind==='flag'){friends.forEach(v=>v.done=false);s.flag=false;}
    for(const hit of seq){
      const a=s.units[hit.id],t=s.units[hit.other];
      if(!a.hp||!t.hp)break;
      const miss=!hit.heal&&rand(s)>=hit.hit,critical=!miss&&!hit.heal&&rand(s)<hit.crit;
      const amount=miss?0:hit.damage*(critical?2:1);
      t.hp=hit.heal?t.hp+amount:Math.max(0,t.hp-amount);
      res.events.push({...hit,miss,critical,amount,hp:t.hp});
      if(!t.hp&&t.enemy)s.kills++;
    }
    if(seq.length){
      const hero=u.enemy?b:u,foe=u.enemy?u:b;
      res.xp=hero.hp?(seq[0].heal?45:!foe.hp?65:res.events.some(e=>e.id===hero.id)?32:8):0;
      res.level=gain(hero,res.xp);res.hero=hero.id;
    }
    judge(s);return res;
  }
  const tower=key(7,4);
  function judge(s){
    if(!s.units[0].hp || (s.stage===1&&at(s,tower)?.enemy))s.phase='lost';
    else if(!living(s).some(u=>u.enemy&&(s.stage===1||u.boss)))s.phase='won';
  }
  function beginEnemy(s){
    s.phase='enemy';
    for(const u of living(s))if(u.enemy)u.done=false;
  }
  function nextTurn(s){
    if(s.stage===1&&s.turn===5){s.phase='won';return;}
    s.turn++;s.phase='player';
    if(s.stage===1&&s.turn===3)deploy(s,chapters[1].reinforcements);
    for(const u of living(s)){
      u.done=false;
      if(!u.enemy)u.hp=Math.min(u.max,u.hp+ground(s,u.p)[4]);
    }
  }
  function plan(s,u){
    const moves=paths(s,u),guard=s.stage===1;
    const wait=p=>({kind:'wait',p});
    if(guard&&moves.stops.includes(tower))return wait(tower);
    const options=[];
    for(const p of moves.stops){
      for(const b of targets(s,u,p)){
        const seq=forecast(s,u,p,b);
        const value=seq.reduce((n,h)=>n+h.damage*h.hit/100*(h.id===u.id?1:-0.37),0);
        const kill=seq.filter(h=>h.id===u.id).reduce((n,h)=>n+h.damage,0)>=b.hp;
        const score=value+(kill?25:0)+ground(s,p)[2]+ground(s,p)[3]/14-(guard?dist(p,tower)*2:0);
        options.push({kind:'battle',p,b,score});
      }
    }
    if(options.length)return options.sort((a,b)=>b.score-a.score)[0];
    if(!u.mov||u.alarm>s.turn)return wait(u.p);
    const all=paths(s,u,Infinity);
    const goals=guard?[tower]:living(s).filter(v=>!v.enemy).map(v=>v.p);
    const weight=p=>all.cost.get(p)+Math.min(...goals.map(g=>dist(p,g)))*100;
    const dest=all.stops.sort((a,b)=>weight(a)-weight(b))[0];
    const step=all.route(dest).filter(p=>moves.stops.includes(p)).pop();
    return wait(step??u.p);
  }
  return {W,H,key,X,Y,dist,grounds,chapters,start,living,at,tile,ground,pass,paths,reach,targets,
    forecast,refreshable,act,beginEnemy,nextTurn,plan,tower};
})();
if(typeof module!=='undefined')module.exports=War;
