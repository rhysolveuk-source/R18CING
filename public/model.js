export const text=v=>v==null?"":String(v);
export const num=v=>{if(v==null||text(v).trim()==="")return null;const n=Number(text(v).replace(/,/g,"").replace(/%$/,""));return Number.isFinite(n)?n:null;};
export const bool=v=>v===true||text(v).toLowerCase()==="true";
export const secs=v=>{
  const s=text(v).trim();if(!s)return null;
  if(s.includes(":")){const parts=s.split(":").map(Number);if(parts.some(x=>!Number.isFinite(x)))return null;return parts.reduce((a,b)=>a*60+b,0)>0?parts.reduce((a,b)=>a*60+b,0):null;}
  const n=num(s);return n>0?n:null;
};
export const lap=v=>{const n=secs(v);if(n==null)return "—";const ms=Math.round(n*1000);return Math.floor(ms/60000)+":"+String(Math.floor(ms/1000)%60).padStart(2,"0")+"."+String(ms%1000).padStart(3,"0");};
export const fmt=(v,d=0)=>num(v)==null?"—":num(v).toLocaleString("en-GB",{minimumFractionDigits:d,maximumFractionDigits:d});
export const signed=(v,d=0,suffix="")=>num(v)==null?"—":(num(v)>0?"+":"")+fmt(v,d)+suffix;
export const cleanRace=r=>r["Session type"]==="Race"&&bool(r.Official)&&!bool(r["AI session"]);
export const irRace=r=>cleanRace(r)&&text(r.Sim).toLowerCase()==="iracing"&&(!r.Category||r.Category==="SportsCar");
export function dateValue(v){
  const s=text(v).trim();let m=s.match(/^(\d{4})-(\d\d)-(\d\d)/);if(m)return Date.UTC(+m[1],+m[2]-1,+m[3]);
  m=s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})/);if(m)return Date.UTC(+m[3],+m[2]-1,+m[1]);
  const n=Date.parse(s);return Number.isNaN(n)?0:n;
}
export function ordered(rows){return [...rows].sort((a,b)=>(dateValue(b.Date||b["Date saved"]||b["Week starting"])-dateValue(a.Date||a["Date saved"]||a["Week starting"]))||text(b["Start time"]).localeCompare(text(a["Start time"]))||(b._row||0)-(a._row||0));}
export function benchmark(r){
  const target=secs(r["Garage 61 lap (type it)"]), practice=secs(r["Practice best"]), race=secs(r["Race best (clean)"]);
  const best=Math.min(practice??Infinity,race??Infinity);
  if(target==null||!Number.isFinite(best))return {label:"Not assessed",tone:"",delta:null,best:Number.isFinite(best)?best:null,target};
  const delta=best-target, pct=delta/target*100;
  return {label:pct<=0?"Target met":pct<=0.5?"Within 0.5%":pct<=1?"Within 1%":pct<=2?"Within 2%":"Needs pace",tone:pct<=0.5?"good":pct<=2?"warn":"bad",delta,pct,best,target};
}
export function ukParts(now=new Date()){
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",hourCycle:"h23",hour:"2-digit",minute:"2-digit",second:"2-digit",day:"2-digit",month:"short"}).formatToParts(now);
  return Object.fromEntries(parts.map(p=>[p.type,p.value]));
}
export function currentWeek(rows,now=new Date()){
  const p=ukParts(now), months=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"], today=months.indexOf(p.month.toLowerCase())*32+Number(p.day);
  const match=rows.find(r=>{
    const m=text(r["Dates (UK)"]).match(/(\d+)\s+([A-Za-z]{3})\w*\s+to\s+(\d+)\s+([A-Za-z]{3})/);if(!m)return false;
    const a=months.indexOf(m[2].toLowerCase())*32+Number(m[1]),b=months.indexOf(m[4].toLowerCase())*32+Number(m[3]);
    return a<=b?today>=a&&today<=b:today>=a||today<=b;
  });
  return text(match?.Week||rows[0]?.Week||"1");
}
export function nextRace(schedule,now=new Date()){
  const s=text(schedule).toLowerCase();
  if(!/every (?:2 hours|hour|30 minutes)/.test(s))return null;
  // Only parse the explicit recurrence patterns present in the focus schedule.
  const p=ukParts(now),hour=Number(p.hour),minute=Number(p.minute),second=Number(p.second);
  const slots=[...s.matchAll(/:(\d{2})/g)].map(x=>+x[1]).filter(n=>n<60);
  let mins=slots.slice(0,s.includes("30 minutes")?2:1);
  if(s.includes("on the hour"))mins=[0];
  if(!mins.length)return null;
  for(let i=0;i<=180;i++){
    const abs=hour*60+minute+i,h=Math.floor(abs/60)%24,m=abs%60;
    if(i===0&&second>0)continue;
    if(s.includes("every 2 hours")&&((s.includes("odd hours")&&h%2!==1)||(!s.includes("odd hours")&&h%2!==0)))continue;
    if(mins.includes(m))return{minutes:i,time:String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")};
  }
  return null;
}
