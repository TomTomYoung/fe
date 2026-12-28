const test=require('node:test');
const assert=require('node:assert/strict');
const w=require('./rules.js');
const {start,chapters,key,paths,at,act,forecast,targets,beginEnemy,nextTurn,plan,living,tower}=w;

test('All battlefield rows, spawn points, paths and landing cells are valid',()=>{
  for(let i=0;i<chapters.length;i++){
    const s=start(i);
    assert.equal(chapters[i].terrain.length,10);
    for(const row of chapters[i].terrain){
      assert.equal(row.length,15);
      for(const tile of row)assert.ok(w.grounds[tile]);
    }
    const all=living(s);
    assert.equal(new Set(all.map(u=>u.p)).size,all.length);
    for(const u of all){
      assert.ok(w.pass(s,u.p));
      const m=paths(s,u);
      for(const p of m.stops){
        assert.ok(!at(s,p)||at(s,p)===u);
        let last=u.p,cost=0;
        for(const q of m.route(p)){
          assert.equal(w.dist(last,q),1);
          assert.ok(!at(s,q)||at(s,q).enemy===u.enemy);
          cost+=w.ground(s,q)[1];last=q;
        }
        assert.equal(last,p);assert.equal(cost,m.cost.get(p));assert.ok(cost<=u.mov);
      }
    }
  }
});

test('Only the bridges cross the river. Occupied squares, water and invalid actions are blocked',()=>{
  const s=start(),u=s.units[0],before=JSON.stringify(s);
  for(let y=0;y<10;y++)assert.equal(w.pass(s,key(7,y)),y===2||y===7);
  for(const p of [key(7,6),s.units[1].p,s.units[5].p,999])assert.equal(act(s,u,p,'wait'),null);
  assert.equal(act(s,u,u.p,'battle',s.units[5]),null);
  assert.equal(act(s,u,u.p,'flag'),null);
  assert.equal(act(s,u,u.p,'potion'),null);
  assert.equal(JSON.stringify(s),before);
});

test('Opening attack has weapon advantage, counter, follow-up and a guaranteed kill',()=>{
  for(let seed=0;seed<50;seed++){
    const s=start(0,null,seed),u=s.units[0],v=s.units[5],p=key(5,7);
    assert.deepEqual(forecast(s,u,p,v).map(e=>[e.id,e.damage,e.hit]),[[0,11,100],[5,5,57],[0,11,100]]);
    const result=act(s,u,p,'battle',v);
    assert.equal(v.hp,0);assert.equal(u.xp,65);assert.equal(s.kills,1);
    assert.equal(result.events.at(-1).id,0);
    assert.equal(act(s,u,p,'wait'),null);
  }
});

test('Attacking from bow range avoids melee counters. Staff only treats injured friends',()=>{
  const s=start(),archer=s.units[2],cleric=s.units[3],v=s.units[5];
  assert.deepEqual(forecast(s,archer,key(4,7),v).map(h=>h.id),[2,2]);
  assert.deepEqual(forecast(s,archer,key(5,7),v),[]);
  assert.equal(targets(s,cleric,cleric.p).length,0);
  archer.hp=1;
  const heal=act(s,cleric,cleric.p,'battle',archer);
  assert.equal(heal.events.length,1);assert.equal(archer.hp,14);
  assert.equal(heal.xp,45);assert.equal(cleric.hp,cleric.max);
});

test('Flag restores nearby spent allies exactly once. Levels, not wounds, carry over',()=>{
  const s=start(0,null,0),[u,k]=s.units;
  k.done=true;
  assert.ok(act(s,u,u.p,'flag'));
  assert.equal(k.done,false);assert.equal(s.flag,false);
  nextTurn(s);k.done=true;
  assert.equal(act(s,u,u.p,'flag'),null);
  u.xp=90;act(s,u,key(5,7),'battle',s.units[5]);
  assert.equal(u.lv,2);assert.equal(u.xp,55);k.hp=0;
  const next=start(1,s);
  assert.equal(next.units[0].lv,2);assert.equal(next.units[1].hp,k.max);
  assert.ok(next.flag);assert.equal(next.units[0].done,false);
});

test('A tower capture loses immediately. Defending five enemy phases wins',()=>{
  const s=start(1);beginEnemy(s);
  const foe=s.units[6];foe.p=key(7,2);
  assert.notEqual(plan(s,foe).p,tower);
  s.units[1].hp=0;
  assert.equal(plan(s,foe).p,tower);
  act(s,foe,tower,'wait');assert.equal(s.phase,'lost');
  const defense=start(1);
  for(let i=1;i<=5;i++){
    assert.equal(defense.turn,i);beginEnemy(defense);nextTurn(defense);
    if(i===2){
      const troops=living(defense);
      assert.equal(troops.length,16);
      assert.equal(new Set(troops.map(v=>v.p)).size,troops.length);
      assert.ok(troops.every(v=>w.pass(defense,v.p)));
    }
  }
  assert.equal(defense.phase,'won');
});

test('Defeat and victory interrupt an exchange and the enemy phase',()=>{
  const s=start(0,null,5),[u]=s.units,v=s.units[5];
  u.hp=1;v.acc=200;u.def=0;beginEnemy(s);
  const res=act(s,v,key(4,7),'battle',u);
  assert.equal(s.phase,'lost');assert.equal(res.events.length,1);
  const t=start(2,null,0),boss=t.units.at(-1),hero=t.units[0];
  boss.hp=1;hero.p=key(7,3);hero.acc=150;
  assert.equal(act(t,hero,hero.p,'battle',boss).events.length,1);
  assert.equal(t.phase,'won');
});
