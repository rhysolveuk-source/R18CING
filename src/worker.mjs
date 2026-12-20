// Every route, including assets, is protected by Basic authentication over HTTPS.
// Use a randomly generated, unique password; optionally put Cloudflare Access in front.
const json = (body, status=200) => new Response(JSON.stringify(body), {
  status, headers: {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}
});
async function equal(a,b) {
  const hash = async s => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x,y] = await Promise.all([hash(a),hash(b)]);
  let diff=0; for(let i=0;i<x.length;i++) diff|=x[i]^y[i]; return diff===0;
}
async function authenticate(request,env) {
  if (!env.HQ_PASSWORD || env.HQ_PASSWORD.length<24) return new Response("HQ setup required. Configure HQ_PASSWORD (at least 24 characters) in Cloudflare secrets.", {status:503,headers:{"Cache-Control":"no-store"}});
  const auth = request.headers.get("Authorization")||"";
  let valid=false;
  if(auth.startsWith("Basic ")) {
    try { valid=await equal(atob(auth.slice(6)),(env.HQ_USER||"rhys")+":"+env.HQ_PASSWORD); } catch {}
  }
  return valid?null:new Response("Sign in to R18CING HQ.", {status:401,headers:{"WWW-Authenticate":'Basic realm="R18CING HQ", charset="UTF-8"',"Cache-Control":"no-store"}});
}
export default {
  async fetch(request,env) {
    const denied=await authenticate(request,env); if(denied)return denied;
    const url=new URL(request.url);
    if(url.pathname==="/api/status") return json({configured:!!(env.SHEETS_WEBAPP_URL&&env.SHEETS_API_TOKEN),version:"0.1.0"});
    if(url.pathname.startsWith("/api/")) {
      if(!env.SHEETS_WEBAPP_URL||!env.SHEETS_API_TOKEN) return json({error:"Google Sheets connection not configured."},503);
      let action, args={};
      if(request.method==="GET"&&url.pathname==="/api/snapshot") action="snapshot";
      else if(request.method==="GET"&&url.pathname==="/api/laps") {
        action="laps"; args.key=url.searchParams.get("key");
        if(!args.key||args.key.length>160) return json({error:"Missing session key."},400);
      } else if(request.method==="POST"&&url.pathname==="/api/edit") {
        // Reject browser cross-site requests, even if Basic auth is remembered.
        if(request.headers.get("Origin")!==url.origin || !request.headers.get("Content-Type")?.startsWith("application/json")) return json({error:"Invalid origin or content type."},403);
        try { const raw=await request.text(); if(raw.length>12000)return json({error:"Request too large."},413); args=JSON.parse(raw); } catch{return json({error:"Invalid request."},400);}
        if(!args||typeof args!=="object"||Array.isArray(args))return json({error:"Invalid request."},400);
        action="edit";
      } else return json({error:"Not found."},404);
      try {
        const upstream=new URL(env.SHEETS_WEBAPP_URL);
        if(upstream.protocol!=="https:"||upstream.hostname!=="script.google.com"||!upstream.pathname.endsWith("/exec"))return json({error:"Invalid Apps Script deployment URL."},503);
        const res=await fetch(upstream,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...args,action,token:env.SHEETS_API_TOKEN}),redirect:"follow"});
        if(!res.ok)return json({error:"Google Sheets request failed. Check deployment settings."},502);
        const body=await res.json();
        if(!body.ok)return json({error:body.error||"Apps Script rejected the request."},body.conflict?409:502);
        return json(body);
      } catch {return json({error:"Unable to reach the Google Sheets API. Check the deployment and try again."},502);}
    }
    if(request.method!=="GET"&&request.method!=="HEAD") return json({error:"Method not allowed."},405);
    const res=await env.ASSETS.fetch(request);
    const headers=new Headers(res.headers);
    headers.set("Cache-Control","no-store"); headers.set("X-Content-Type-Options","nosniff");
    headers.set("X-Frame-Options","DENY"); headers.set("Referrer-Policy","no-referrer");
    headers.set("Content-Security-Policy","default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    return new Response(res.body,{status:res.status,headers});
  }
};
