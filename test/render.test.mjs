import test from 'node:test';import assert from 'node:assert/strict';
test('render all eight app pages with fictional data',async()=>{
 const els=new Map();
 const element=id=>{if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',className:'',disabled:false,classList:{add(){},remove(){},toggle(){}},getBoundingClientRect(){return{width:600,height:250}},getContext(){const dummy=()=>{};return new Proxy({createLinearGradient:()=>({addColorStop:dummy})},{get:(t,k)=>t[k]??dummy})}});return els.get(id);};
 const events={};globalThis.document={getElementById:id=>id==='rating'&&!element('main').innerHTML.includes('id="rating"')?null:element(id),addEventListener(){}};
 globalThis.window={addEventListener:(k,v)=>events[k]=v,devicePixelRatio:1,scrollTo(){}};globalThis.location={hash:'#overview',search:'?demo=1'};
 await import('../public/app.js');
 assert.match(element('main').innerHTML,/Pit Wall/);
 for(const [route,title] of [['planner','Race Planner'],['sessions','Session History'],['development','Driver Development'],['debrief','Race Debrief'],['content','Content Studio'],['clips','Clip Library'],['brands','Partners'],['settings','Settings']]){
  location.hash='#'+route;events.hashchange();assert.ok(element('main').innerHTML.includes(title),route);
 }
});
