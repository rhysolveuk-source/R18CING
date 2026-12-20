import test from 'node:test';import assert from 'node:assert/strict';import worker from '../src/worker.mjs';
const secret='test-only-long-password-not-production';
const env={HQ_PASSWORD:secret,ASSETS:{fetch:async()=>new Response('asset')}};
const auth='Basic '+btoa('rhys:'+secret);
test('fail closed without password; protect both assets and API',async()=>{
 assert.equal((await worker.fetch(new Request('https://hq.example/'),{})).status,503);
 for(const path of ['/','/assets/wordmark.webp','/api/snapshot'])assert.equal((await worker.fetch(new Request('https://hq.example'+path),env)).status,401);
});
test('authorized static response prevents cache and embedding',async()=>{
 const r=await worker.fetch(new Request('https://hq.example/',{headers:{Authorization:auth}}),env);
 assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('X-Frame-Options'),'DENY');
});
test('missing sheet connection and cross-site edits are rejected',async()=>{
 const r=await worker.fetch(new Request('https://hq.example/api/snapshot',{headers:{Authorization:auth}}),env);assert.equal(r.status,503);
 const x=await worker.fetch(new Request('https://hq.example/api/edit',{method:'POST',headers:{Authorization:auth,'Content-Type':'application/json',Origin:'https://other.example'},body:'{}'}),{...env,SHEETS_WEBAPP_URL:'https://script.google.com/macros/s/test/exec',SHEETS_API_TOKEN:'test-only'});assert.equal(x.status,403);
});
test('authorized API sends server-side token only to configured upstream',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async(url,init)=>{assert.equal(url.hostname,'script.google.com');const b=JSON.parse(init.body);assert.equal(b.token,'server-only-test');assert.equal(b.action,'snapshot');return new Response(JSON.stringify({ok:true,data:{}}));};
 try{const r=await worker.fetch(new Request('https://hq.example/api/snapshot',{headers:{Authorization:auth}}),{...env,SHEETS_WEBAPP_URL:'https://script.google.com/macros/s/test/exec',SHEETS_API_TOKEN:'server-only-test'});assert.equal(r.status,200);assert.equal((await r.json()).ok,true);}finally{globalThis.fetch=old;}
});
