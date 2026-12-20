import {demo} from "./demo.js";
import {text,num,bool,secs,lap,fmt,signed,cleanRace,irRace,ordered,benchmark,currentWeek,nextRace} from "./model.js";
const $=id=>document.getElementById(id), esc=s=>text(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nav=[["overview","◉","Pit Wall",""],["planner","▦","Race Planner","RACING"],["sessions","▤","Session History",""],["development","◈","Driver Development",""],["debrief","□","Race Debrief",""],["content","▣","Content Studio","MEDIA"],["clips","▷","Clip Library",""],["brands","◇","Partners",""],["settings","⚙","Settings","SYSTEM"]];
let state={data:{},mode:"offline",error:"",syncedAt:null,page:location.hash.slice(1)||"overview",week:null,sim:"All",query:"",type:"All",clipPick:"All",sessionKey:null,missing:[]};
let selectedChart=null;
const data=k=>state.data[k]||[];
const isDemo=()=>state.mode==="demo", live=()=>state.mode==="live";
const str=v=>esc(v||"—");
const pill=(s,t="")=>'<span class="pill '+t+'">'+esc(s)+'</span>';
const btn=(s,attr,style="ghost")=>'<button class="button '+style+'" '+attr+'>'+esc(s)+'</button>';
const empty=s=>'<div class="empty">'+esc(s)+'</div>';
const table=(headers,rows)=>rows.length?'<div class="table-wrap"><div class="table-scroll"><table><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((c,i)=>'<td>'+c+'</td>').join("")+'</tr>').join("")+'</tbody></table></div></div>':empty("No matching records.");
const head=(title,sub,action="")=>'<div class="card-head"><div><h2>'+esc(title)+'</h2>'+(sub?'<p>'+esc(sub)+'</p>':"")+'</div>'+action+'</div>';
const card=(title,sub,body,action="")=>'<section class="card">'+head(title,sub,action)+body+'</section>';
const link=(title,to)=>'<a class="card-link" href="#'+to+'">'+esc(title)+' →</a>';
const heading=(title,subtitle,actions="",eyebrow="")=>'<div class="heading"><div>'+(eyebrow?'<div class="eyebrow">'+esc(eyebrow)+'</div>':"")+'<h1>'+esc(title)+'</h1><p class="sub">'+esc(subtitle)+'</p></div>'+actions+'</div>';
const opts=(arr,current)=>arr.map(v=>'<option value="'+esc(v)+'" '+(v===current?"selected":"")+'>'+esc(v)+'</option>').join("");
const cls=v=>num(v)>0?"positive":num(v)<0?"negative":"muted";
const raceRows=()=>ordered(data("races").filter(cleanRace));
const simRows=()=>ordered(data("races").filter(r=>state.sim==="All"||r.Sim===state.sim));
const officialIR=()=>ordered(data("races").filter(irRace));
const recent=()=>raceRows()[0];
const focusRows=()=>data("focus").filter(r=>text(r.Week)===state.week);
const currentIR=()=>{const rows=ordered(data("races").filter(r=>text(r.Sim).toLowerCase()==="iracing"&&bool(r.Official)&&!bool(r["AI session"])&&(!r.Category||r.Category==="SportsCar")&&(num(r["iRating after"])||num(r["iRating at start"]))));const r=rows[0];return r?{rating:num(r["iRating after"])??num(r["iRating at start"]),lic:r["Licence after"]||r.Licence,date:r.Date,provisional:!r["iRating after"]&&r["Session type"]==="Race"}:null;};
function kpi(label,value,detail,tone="",icon=""){return '<article class="card kpi"><div class="label">'+esc(label)+'<span class="mini-icon">'+icon+'</span></div><div class="big '+tone+'">'+esc(value)+'</div><div class="metric-note">'+detail+'</div></article>';}
function connection(){
 const name=live()?"Sheets connected":isDemo()?"Sample data":"Not connected";
 $("connectionLabel").textContent=name;$("connectionDot").className="dot "+(live()?"online":isDemo()?"demo":"");
 $("connectionSub").textContent=live()?"Read/write API":isDemo()?"Preview only":"Setup required";
 $("source").className="source "+(live()?"live":isDemo()?"demo":"");$("source").textContent=live()?"● SHEETS SYNC":isDemo()?"● DEMO DATA":"OFFLINE";
}
function navRender(){let html="";for(const [id,ico,label,section] of nav){if(section)html+='<div class="nav-section">'+section+'</div>';html+='<a href="#'+id+'" class="'+(state.page===id?"active":"")+'"><span class="nav-icon" aria-hidden="true">'+ico+'</span>'+label+'</a>';} $("nav").innerHTML=html;$("crumb").textContent="Workspace / "+(nav.find(r=>r[0]===state.page)?.[2]||"Pit Wall");}
function notice(){
 if(isDemo())return '<div class="notice"><span><b>Demo mode.</b> These are invented example records. Connect your Google Sheet to see your own data.</span>'+btn("Connection settings",'data-go="settings"')+'</div>';
 if(!live())return '<div class="notice error"><span><b>Google Sheets not connected.</b> '+esc(state.error||"Configure the Apps Script integration to load your data.")+'</span>'+btn("Try sample data",'data-demo="1"')+'</div>';
 if(state.error)return '<div class="notice error"><span>Last refresh failed: '+esc(state.error)+'. Previous results remain visible.</span></div>';
 if(state.missing.length)return '<div class="notice">Missing tabs: '+esc(state.missing.join(", "))+'</div>';
 return "";
}
function filterWeek(){const weeks=[...new Set(data("focus").map(r=>text(r.Week)))];return '<label> <select id="week" aria-label="Race week">'+opts(weeks.length?weeks:["1"],state.week)+'</select></label>';}
function raceTable(rows){return table(["Date / circuit","Car / sim","Grid → finish","Best clean","Incidents","iRating",""],rows.map(r=>[ '<strong>'+str(r.Track)+'</strong><small>'+str(r.Date)+' · '+str(r.Layout)+'</small>', '<strong>'+str(r.Car)+'</strong><small>'+str(r.Sim)+' · '+str(r["Session type"])+'</small>', str(r.Grid)+' → <b>'+str(r.Finish)+'</b>', lap(r["Best clean lap (s)"]), str(r.Incidents), '<span class="'+cls(r["iRating change"])+'">'+signed(r["iRating change"])+'</span>', '<button class="action" data-race="'+esc(r["Session key"])+'">Debrief →</button>']));}
function overview(){
 const w=ordered(data("weekly"))[0]||{},last=recent(),ir=currentIR(),races=officialIR(),incs=num(w["Race incidents"]),laps=num(w["Race laps"]),incRate=incs!=null&&laps>0?incs/laps*100:null;
 const weeklyChange=w["iRating change"];
 let upcoming=focusRows().map(r=>({...r,next:nextRace(r["Race times (UK)"])})).filter(r=>r.next).sort((a,b)=>a.next.minutes-b.next.minutes);
 const upcomingRow=state.week===currentWeek(data("focus"))?upcoming[0]:null, comp=upcomingRow?benchmark(upcomingRow):null;
 const highlight=upcomingRow?'<div class="race-highlight"><div class="race-banner">'+pill(upcomingRow.next.time+" UK","warn")+'<h3>'+str(upcomingRow.Track)+'</h3><div class="sub">'+str(upcomingRow.Series)+' · '+str(upcomingRow["My car (edit)"])+'</div></div><div class="race-metrics"><div><small>Next start</small><b>'+upcomingRow.next.time+'</b></div><div><small>Target</small><b>'+lap(comp.target)+'</b></div><div><small>Best</small><b>'+lap(comp.best)+'</b></div></div><a class="button wide" href="#planner">Open race planner →</a></div>':empty("Select a current race week with supported schedule times.");
 const ratingVals=races.filter(r=>num(r["iRating after"])!=null).slice(0,18).reverse().map(r=>({label:r.Date,value:num(r["iRating after"])}));
 const queue=data("clips").filter(r=>!bool(r.TikTok)||!bool(r["YT Shorts"])||!bool(r["IG Reels"]));
 const best=data("clips").filter(r=>r["Clipper pick"]==="Best").length;
 const pace=focusRows().filter(r=>secs(r["Garage 61 lap (type it)"])!=null).slice(0,4);
 return heading("Pit Wall","Your race performance, preparation and content queue.",'<div class="filters">'+filterWeek()+'</div>','SEASON • WEEK '+(state.week||"—"))+
 notice()+
 '<div class="kpis">'+kpi("Sports Car iRating",fmt(ir?.rating),'<span class="'+cls(weeklyChange)+'">'+signed(weeklyChange)+'</span> latest logged week', "", "↗")+kpi("Safety rating",ir?.lic||"—",ir?.provisional?"Latest observed · pending race update":"Latest observed licence","","◈")+kpi("Clean race laps",w["Clean race laps (excl. lap 1)"]||"—",esc(w["Week starting"]||"Latest logged week"),"","✓")+kpi("Incidents / 100 laps",fmt(incRate,1),esc(w["Official races"]||"—")+" official races in latest week","","!")+'</div>'+
 '<div class="grid">'+card("iRating trend","Official Sports Car races · recorded post-race ratings",ratingVals.length>1?'<div class="chart-wrap"><canvas id="rating" aria-label="iRating trend"></canvas></div><div class="chart-key"><span>iRating</span></div>':empty("Not enough recorded post-race ratings."),link("History","sessions"))+card("Next focus race","UK time · based on focus schedule",highlight)+'</div>'+
 '<div class="grid">'+card("Recent races","Latest recorded official sessions",raceTable(raceRows().slice(0,4)),link("All sessions","sessions"))+card("Circuit pace","Best clean lap against manual Garage 61 target",'<div class="card-body">'+(pace.length?pace.map(r=>{const b=benchmark(r);return '<div class="track-row"><div><strong>'+str(r.Track.split(" - ")[0])+'</strong><small>'+str(r["My car (edit)"])+'</small></div><div class="time">'+pill(b.label,b.tone)+'<small class="'+(b.delta==null?"":b.delta<=0?"positive":"negative")+'">'+signed(b.delta,3,"s")+'</small></div></div>';}).join(""):empty("No benchmarks for this week."))+'</div>',link("Development","development"))+'</div>'+
 '<div class="grid equal">'+card("Content queue","From your Content Plan",'<div class="card-body"><div class="queue-count">'+data("content").filter(r=>text(r.Status).toLowerCase()!=="published").length+'</div><div class="sub">Items not yet published</div><div class="progress"><i style="width:'+((data("content").filter(r=>text(r.Status).toLowerCase()==="published").length/(data("content").length||1))*100)+'%"></i></div></div>',link("Content Studio","content"))+card("Clip library","Recorded highlight metadata",'<div class="card-body"><div class="queue-count">'+best+'</div><div class="sub">Best-rated clips · '+queue.length+' with distribution remaining</div></div>',link("Review clips","clips"))+'</div>'+
 '<p class="footer-note">iRating and licence reflect the latest logged observations, not a live iRacing feed. Benchmarks do not yet account for weather or fixed/open setup differences.</p>';
}
function planner(){
 const rows=focusRows().filter(r=>text(r.Series+" "+r.Track+" "+r["My car (edit)"]).toLowerCase().includes(state.query.toLowerCase()));
 const view=rows.map(r=>{const b=benchmark(r),n=nextRace(r["Race times (UK)"]);return ['<strong>'+str(r.Series)+'</strong><small>'+str(r["Race length"])+'</small>','<strong>'+str(r.Track)+'</strong><small>'+str(r["My car (edit)"])+'</small>',n?'<strong>'+n.time+' UK</strong><small>'+str(r["Race times (UK)"])+'</small>':str(r["Race times (UK)"]),lap(b.best),lap(b.target),pill(b.label,b.tone),signed(b.delta,3,"s")];});
 return heading("Race Planner","Focus series, weekly circuits and your pace targets.",'<div class="filters">'+filterWeek()+'<input id="search" type="search" placeholder="Search series or circuit" value="'+esc(state.query)+'"></div>')+notice()+card("Focus schedule","Week "+state.week+" · preview of all logged focus series",table(["Series","Circuit / car","Next start","Best clean","Target","Pace","Delta"],view))+ '<p class="footer-note">Times are indicative and use the UK recurring schedule text. Verify registration and current weather in iRacing. Select the intended week; future-week start times refer to recurring slots, not confirmed event dates.</p>';
}
function sessions(){
 let rows=simRows().filter(r=>(state.type==="All"||r["Session type"]===state.type)&&text([r.Track,r.Car,r.Series,r["Session key"]].join(" ")).toLowerCase().includes(state.query.toLowerCase()));
 const types=["All",...new Set(data("races").map(r=>r["Session type"]).filter(Boolean))];
 return heading("Session History","Recorded sessions across iRacing and Le Mans Ultimate.",'<div class="filters"><select id="sim">'+opts(["All",...new Set(data("races").map(r=>r.Sim).filter(Boolean))],state.sim)+'</select><select id="type">'+opts(types,state.type)+'</select><input id="search" type="search" value="'+esc(state.query)+'" placeholder="Track, car or series">'+btn("Export CSV",'data-export="sessions"')+'</div>')+notice()+card(rows.length+" sessions","Most recent first · select a session for analysis",raceTable(rows.slice(0,150)))+(rows.length>150?'<p class="footer-note">Showing the first 150 results; export includes all matching sessions.</p>':"");
}
function development(){
 const rows=focusRows(), w=ordered(data("weekly"))[0]||{}, previous=ordered(data("weekly"))[1]||{};
 const metrics=[["Clean laps","Clean race laps (excl. lap 1)"],["Positions gained","Avg places gained"],["Lap-time deviation","Avg clean lap std dev (s)"],["Gap to pole","Avg gap to pole (%)"],["Incidents/race","Incidents per race"],["iRating change","iRating change"],["Retired races","Retired races"]];
 return heading("Driver Development","Measure pace, consistency, safety and racecraft.",'<div class="filters">'+filterWeek()+'</div>')+notice()+
 '<div class="grid equal">'+card("Weekly comparison","The two most recent recorded weeks",table(["Metric","Previous","Latest"],metrics.map(([n,k])=>[esc(n),str(previous[k]),"<b>"+str(w[k])+"</b>"])))+card("Focus readiness","Best clean lap vs target — not a complete race-readiness score",'<div class="card-body">'+(rows.length?rows.map(r=>{const b=benchmark(r);return '<div class="track-row"><div><strong>'+str(r.Track)+'</strong><small>'+str(r.Series)+'</small></div><div class="time">'+pill(b.label,b.tone)+'<small>'+signed(b.delta,3,"s")+'</small></div></div>'}).join(""):empty("No focus records."))+'</div>')+'</div>'+
 card("Garage 61 comparison","Manual targets and focus reference drivers",table(["Circuit","Car","Practice","Race best","Manual target","2250–2750 best","Sample"],rows.map(r=>[str(r.Track),str(r["My car (edit)"]),lap(r["Practice best"]),lap(r["Race best (clean)"]),lap(r["Garage 61 lap (type it)"]),lap(r["G61 best, 2250-2750 iR"]),str(r["G61 drivers 2250-2750"])])))+'<p class="footer-note">Small reference samples and mismatched setups, weather or layouts can skew comparisons. The sheet’s target is the baseline; a target achieved does not guarantee race readiness.</p>';
}
function debrief(){
 const r=recent();
 return heading("Race Debrief","Turn recorded sessions into a practical improvement plan.")+notice()+
 (r?card("Latest official race",r.Date+' · '+r.Sim,'<div class="card-body"><h3>'+str(r.Track)+'</h3><p class="sub">'+str(r.Car)+'</p><div class="race-metrics"><div><small>Position</small><b>P'+str(r.Finish)+'</b></div><div><small>Best clean</small><b>'+lap(r["Best clean lap (s)"])+'</b></div><div><small>Race avg</small><b>'+lap(r["My race avg (s)"])+'</b></div></div>'+btn("Analyse race",'data-race="'+esc(r["Session key"])+'"',"")+'</div>'):empty("No official races available."))+
 '<div class="section-heading"><h2>Debrief production records</h2></div>'+card("Saved episodes","Records from the Debrief sheet",table(["Episode","Track / car","Problem","Result","Status"],data("debrief").map(r=>[str(r.Episode),str(r.Track)+"<small>"+str(r.Car)+"</small>",str(r.Problem),str(r.Result),str(r.Status)])))+
 '<div class="section-heading"><h2>Browse races</h2></div>'+card("Recent official races","Open any logged session",raceTable(raceRows().slice(0,20)));
}
function content(){
 const groups=[["Ideas & planning",v=>!["recorded","editing","scheduled","published","posted"].includes(v)],["Production",v=>["recorded","editing","scheduled"].includes(v)],["Published",v=>["published","posted"].includes(v)]];
 const records=data("content").filter(r=>text(r.Title+" "+r.Hook+" "+r.Platforms).toLowerCase().includes(state.query.toLowerCase()));
 return heading("Content Studio","Plan, produce and publish your R18CING content.",'<div class="filters"><input id="search" type="search" placeholder="Search content" value="'+esc(state.query)+'"></div>')+notice()+'<div class="board">'+groups.map(([name,fn])=>{const items=records.filter(r=>fn(text(r.Status).toLowerCase()));return '<section class="board-col"><div class="board-title">'+esc(name)+'<span>'+items.length+'</span></div>'+(items.length?items.map(r=>'<article class="story">'+pill(r.Format||"Content")+'<h3>'+str(r.Title)+'</h3><p>'+str(r.Hook)+'</p><div class="story-foot">'+pill(r.Status||"No status")+'<span class="muted">'+str(r.Platforms)+'</span></div><div class="story-foot">'+btn("Edit details",'data-edit="content" data-row="'+r._row+'"','ghost')+'</div></article>').join(""):empty("No items"))+'</section>'}).join("")+'</div>';
}
function clips(){
 const rows=ordered(data("clips")).filter(r=>(state.clipPick==="All"||r["Clipper pick"]===state.clipPick)&&text(r.Moment+" "+r["Clip name"]+" "+r["Stream / race"]).toLowerCase().includes(state.query.toLowerCase()));
 return heading("Clip Library","Review high-scoring highlights and track distribution.",'<div class="filters"><select id="clipPick">'+opts(["All",...new Set(data("clips").map(r=>r["Clipper pick"]).filter(Boolean))],state.clipPick)+'</select><input type="search" id="search" placeholder="Find a clip" value="'+esc(state.query)+'"></div>')+notice()+card(rows.length+" clips","Metadata only — video files remain on your PC",table(["Moment / session","Date","Score","Pick","Published","Status",""],rows.map(r=>['<strong>'+str(r.Moment)+'</strong><small>'+str(r["Stream / race"])+' · '+str(r.Timestamp)+'</small>',str(r["Date saved"]),fmt(r["Clip score"]),pill(r["Clipper pick"]||"Unrated",r["Clipper pick"]==="Best"?"good":"warn"),["TikTok","YT Shorts","IG Reels"].filter(k=>bool(r[k])).map(k=>pill(k,"good")).join(" ")||"—",str(r.Status||r["Clip status"]),btn("Review",'data-edit="clips" data-row="'+r._row+'"','ghost small')])));
}
function brands(){return heading("Partners","Sponsorship and affiliate relationships from your Brands tab.")+notice()+card("Brand register","Contacts and partnership status",table(["Brand","Category","Status","Featured in","Last contact"],data("brands").map(r=>[str(r.Brand),str(r.Category),pill(r.Status||"Not set"),str(r["Featured in"]),str(r["Last contact"])])));}
function settings(){
 return heading("Settings","Data connection, privacy and deployment.")+notice()+
 '<div class="grid equal">'+card("Google Sheets","Data source",'<div class="card-body"><div class="settings-row"><div><h3>Connection</h3><p>'+esc(live()?"Active":"Not connected")+'</p></div>'+pill(live()?"Connected":"Setup required",live()?"good":"warn")+'</div><div class="settings-row"><div><h3>Last successful refresh</h3><p>'+esc(state.syncedAt?new Date(state.syncedAt).toLocaleString("en-GB",{timeZone:"Europe/London"}):"Not yet connected")+'</p></div>'+btn("Refresh",'data-refresh="1"')+'</div><div class="settings-row"><div><h3>Preview sample data</h3><p>Fictional records, isolated from your live sheet.</p></div>'+btn(isDemo()?"Exit demo":"Open demo",'data-demo="'+(isDemo()?"0":"1")+'"')+'</div></div>')+
 card("Data coverage","Records loaded from each source tab",'<div class="card-body">'+["races","focus","weekly","content","clips","debrief","brands","benchmarks","series","ownership"].map(k=>'<div class="settings-row"><span>'+esc(k)+'</span><b>'+data(k).length+'</b></div>').join("")+'</div>')+'</div>'+
 '<section class="card setup-card"><h2>Deployment checklist</h2><ol><li>Deploy the standalone <code>apps-script/Code.gs</code> API as a web app.</li><li>Set its <code>SPREADSHEET_ID</code> and <code>HQ_API_TOKEN</code> properties.</li><li>Enter the matching <code>SHEETS_API_TOKEN</code>, <code>SHEETS_WEBAPP_URL</code> and <code>HQ_PASSWORD</code> secrets in Cloudflare.</li><li>Deploy the GitHub repository using Cloudflare Workers Builds. Refresh this application.</li></ol><p class="sub">Your existing logger and Apps Script receiver require no changes. The app exposes only allowed sheet fields; historical lap lookups are on demand.</p></section>';
}
const pages={overview,planner,sessions,development,debrief,content,clips,brands,settings};
function render(){
 if(!pages[state.page])state.page="overview";
 connection();navRender();$("main").innerHTML=pages[state.page]();
 if(state.page==="overview"){
  const rows=officialIR().filter(r=>num(r["iRating after"])!=null).slice(0,18).reverse();
  if($("rating"))drawChart($("rating"),rows.map(r=>({label:r.Date,value:num(r["iRating after"])})),false);
 }
}
function drawChart(canvas,points,isLap){
 if(!canvas||!points.length)return;
 const box=canvas.getBoundingClientRect();const w=Math.max(250,box.width),h=Math.max(160,box.height),dpi=window.devicePixelRatio||1;
 canvas.width=w*dpi;canvas.height=h*dpi;const c=canvas.getContext("2d");c.scale(dpi,dpi);
 const p={l:48,r:14,t:15,b:33}, cw=w-p.l-p.r,ch=h-p.t-p.b,vals=points.map(v=>v.value),lo=Math.min(...vals),hi=Math.max(...vals),margin=Math.max((hi-lo)*.16,isLap?.1:20),min=lo-margin,max=hi+margin;
 const x=i=>p.l+(points.length===1?cw/2:i*cw/(points.length-1)),y=v=>p.t+ch-(v-min)/(max-min)*ch;
 c.font="10px system-ui";c.textBaseline="middle";c.textAlign="right";
 for(let i=0;i<=4;i++){const yy=p.t+i*ch/4,v=max-i*(max-min)/4;c.strokeStyle="#2e3239";c.beginPath();c.moveTo(p.l,yy);c.lineTo(w-p.r,yy);c.stroke();c.fillStyle="#888e99";c.fillText(isLap?v.toFixed(1):Math.round(v).toLocaleString("en-GB"),p.l-9,yy);}
 const grad=c.createLinearGradient(0,p.t,0,h-p.b);grad.addColorStop(0,"#f5c51835");grad.addColorStop(1,"#f5c51803");c.beginPath();points.forEach((v,i)=>i?c.lineTo(x(i),y(v.value)):c.moveTo(x(i),y(v.value)));c.lineTo(x(points.length-1),h-p.b);c.lineTo(x(0),h-p.b);c.closePath();c.fillStyle=grad;c.fill();
 c.beginPath();points.forEach((v,i)=>i?c.lineTo(x(i),y(v.value)):c.moveTo(x(i),y(v.value)));c.strokeStyle="#f5c518";c.lineWidth=2.5;c.stroke();
 points.forEach((v,i)=>{c.beginPath();c.arc(x(i),y(v.value),3.5,0,2*Math.PI);c.fillStyle=v.dirty?"#ff8585":"#f5c518";c.fill();});
 c.fillStyle="#888e99";c.textAlign="center";
 const step=Math.max(1,Math.ceil(points.length/5));points.forEach((v,i)=>{if(i%step===0||i===points.length-1){const label=isLap?"L"+v.label:text(v.label).replace(/^\d{4}-/,"").slice(0,12);c.fillText(label,x(i),h-14);}});
}
function setPage(next){if(next===state.page)return;state.page=next;state.query="";state.type="All";state.sim="All";state.clipPick="All";$("sidebar").classList.remove("open");render();window.scrollTo(0,0);}
function toast(s){$("toast").textContent=s;$("toast").classList.add("visible");clearTimeout(toast.timer);toast.timer=setTimeout(()=>$("toast").classList.remove("visible"),4000);}
async function refresh(){
 const control=$("refresh");control.disabled=true;
 try{
  const r=await fetch("/api/snapshot",{cache:"no-store"});if(!r.headers.get("content-type")?.includes("application/json"))throw Error("Cloudflare API is not configured.");const p=await r.json();if(!r.ok||!p.ok)throw Error(p.error||"Connection unavailable");
  state.data=p.data;state.mode="live";state.error="";state.missing=p.missing||[];state.syncedAt=p.syncedAt;state.week=currentWeek(data("focus"));toast("Google Sheets refreshed");
 }catch(e){
  state.error=e.message==="Unexpected token '<', \"<!DOCTYPE \"... is not valid JSON"?"Cloudflare API is not configured.":e.message;
  if(state.mode!=="live"&&state.mode!=="demo"){state.mode="offline";state.data={};}
 }finally{control.disabled=false;render();}
}
function setDemo(on){
 state.mode=on?"demo":"offline";state.data=on?structuredClone(demo):{};state.error="";state.syncedAt=null;state.missing=[];state.week=currentWeek(data("focus"));render();
}
function showDialog(html){$("dialogContent").innerHTML=html;if(!$("dialog").open)$("dialog").showModal();}
async function openRace(key){
 const r=data("races").find(x=>x["Session key"]===key);if(!r)return;
 const fields=["Session type","Status","Track wetness","Grid","Finish","Incidents","Best clean lap (s)","My race avg (s)","Avg clean lap (s)","Std dev clean (s)","Pace fade (s)","Fade from lap","Traffic cost (s)","Gap to winner avg (s)","Losing most in","My benchmark (s)","Avg vs benchmark (s)","iRating change"];
 const values=fields.filter(k=>text(r[k])!=="").map(k=>'<div><span>'+esc(k)+'</span><b>'+esc(r[k])+'</b></div>').join("");
 const recommendations=[];
 if(num(r["Traffic cost (s)"])>0.3)recommendations.push("Review laps in traffic and compare clear-air pace before making setup changes.");
 if(num(r["Pace fade (s)"])>0.3)recommendations.push("Check lap-time deterioration late in the stint and compare tyre/fuel and driving conditions.");
 if(num(r.Incidents)>4)recommendations.push("Review incident laps and identify whether contact, off-tracks or loss of control drove the total.");
 if(r["Losing most in"])recommendations.push("Investigate "+r["Losing most in"]+" using your original telemetry; section numbers are not necessarily corners.");
 if(!recommendations.length)recommendations.push("Compare clean lap consistency with a comparable session before drawing conclusions.");
 showDialog('<div class="dialog-head"><div><h2>'+str(r.Track)+'</h2><p class="sub">'+str(r.Car)+' · '+str(r.Date)+' · '+str(r.Sim)+'</p></div>'+pill(r.Status||"Logged")+'</div><div class="data-list">'+values+'</div><h2 class="section-heading">Review priorities</h2><ul>'+recommendations.map(v=>'<li>'+esc(v)+'</li>').join("")+'</ul><h2 class="section-heading">Lap-by-lap</h2><div id="lapDetail">'+(isDemo()?empty("Sample mode does not include real lap records."):empty("Loading lap records…"))+'</div>');
 if(isDemo()||!live())return;
 try{
  const resp=await fetch("/api/laps?key="+encodeURIComponent(key)),p=await resp.json();if(!resp.ok||!p.ok)throw Error(p.error||"Lap lookup failed");const mount=$("lapDetail");if(!mount||!$("dialog").open)return;
  const rows=p.rows||[];
  mount.innerHTML=rows.length?'<div class="chart-wrap"><canvas id="lapChart"></canvas></div>'+table(["Lap","Time","Clean","Incidents","Position"],rows.map(l=>[str(l.Lap),lap(l["Lap time (s)"]),pill(bool(l.Clean)?"Clean":"Other",bool(l.Clean)?"good":"warn"),str(l.Incidents),str(l.Position)])):empty("No recorded laps for this session.");
  if($("lapChart"))drawChart($("lapChart"),rows.filter(l=>secs(l["Lap time (s)"])!=null).map(l=>({label:l.Lap,value:secs(l["Lap time (s)"]),dirty:!bool(l.Clean)})),true);
 }catch(e){if($("lapDetail"))$("lapDetail").innerHTML=empty(e.message);}
}
function editRecord(tableName,row){
 const r=data(tableName).find(x=>x._row===row);if(!r)return;
 const fields=tableName==="clips"?["Title","Hook","Caption","Status","Notes","TikTok","YT Shorts","IG Reels"]:["Title","Hook","Status","Notes"];
 const key=tableName==="clips"?"Clip name":"ID";
 showDialog('<div class="dialog-head"><div><h2>'+str(r.Title||r.Moment||r[key])+'</h2><p class="sub">'+(isDemo()?"Changes apply to the sample preview only.":"Updates are saved to your Google Sheet after confirmation.")+'</p></div></div>'+fields.map(f=>'<div class="settings-row"><div style="flex:1"><label for="ed-'+esc(f)+'">'+esc(f)+'</label>'+(["TikTok","YT Shorts","IG Reels"].includes(f)?'<select id="ed-'+esc(f)+'">'+opts(["TRUE","FALSE"],bool(r[f])?"TRUE":"FALSE")+'</select>':f==="Status"?(tableName==="content"?'<select id="ed-'+esc(f)+'">'+opts([...new Set([text(r[f]),"Suggestion","Storyboarded","Recorded","Editing","Scheduled","Published"])],text(r[f]))+'</select>':'<input id="ed-'+esc(f)+'" value="'+esc(r[f])+'">'):'<textarea id="ed-'+esc(f)+'">'+esc(r[f])+'</textarea>')+'</div>'+btn("Save",'data-save="'+esc(tableName)+'" data-row="'+row+'" data-field="'+esc(f)+'"')+'</div>').join(""));
}
async function saveField(button){
 const k=button.dataset.save,r=data(k).find(x=>x._row===Number(button.dataset.row)),field=button.dataset.field;if(!r)return;
 const value=$("ed-"+field).value,previous=text(r[field]);if(value===previous){toast("No changes");return;}
 if(isDemo()){r[field]=value;render();toast("Preview updated");return;}
 if(!live()){toast("Connect Google Sheets first.");return;}
 if(!confirm("Save this change to your Google Sheet?"))return;
 button.disabled=true;
 try{
  const resp=await fetch("/api/edit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({table:k,row:r._row,key:text(r[k==="clips"?"Clip name":"ID"]),field,previous,value})});const result=await resp.json();if(!resp.ok||!result.ok)throw Error(result.error||"Update failed");
  r[field]=result.value;render();toast("Saved to Google Sheets");
 }catch(e){toast(e.message);}finally{button.disabled=false;}
}
function exportSessions(){
 const records=simRows().filter(r=>(state.type==="All"||state.type===r["Session type"])&&text([r.Track,r.Car,r.Series,r["Session key"]].join(" ")).toLowerCase().includes(state.query.toLowerCase()));
 const keys=["Date","Sim","Session type","Track","Car","Grid","Finish","Best clean lap (s)","Incidents","iRating change"];
 const cell=v=>'"'+text(v).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';
 const csv=[keys.map(cell).join(","),...records.map(r=>keys.map(k=>cell(r[k])).join(","))].join("\r\n");
 const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download=isDemo()?"R18CING_sample_sessions.csv":"R18CING_sessions.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
window.addEventListener("hashchange",()=>setPage(location.hash.slice(1)||"overview"));
$("menu").onclick=()=>$("sidebar").classList.toggle("open");$("refresh").onclick=refresh;$("closeDialog").onclick=()=>$("dialog").close();
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.go)location.hash=b.dataset.go;if(b.dataset.demo!=null)setDemo(b.dataset.demo==="1");if(b.dataset.refresh)refresh();if(b.dataset.race)openRace(b.dataset.race);if(b.dataset.edit)editRecord(b.dataset.edit,Number(b.dataset.row));if(b.dataset.save)saveField(b);if(b.dataset.export)exportSessions();});
document.addEventListener("change",e=>{if(["week","sim","type","clipPick"].includes(e.target.id)){state[e.target.id]=e.target.value;render();}});
document.addEventListener("input",e=>{if(e.target.id==="search"){const pos=e.target.selectionStart;state.query=e.target.value;render();$("search")?.focus();$("search")?.setSelectionRange(pos,pos);}});
let resize;window.addEventListener("resize",()=>{clearTimeout(resize);resize=setTimeout(()=>{if(state.page==="overview"&&$("rating"))render();},180);});
state.week=currentWeek(data("focus"));
if(new URLSearchParams(location.search).get("demo")==="1")setDemo(true);else{render();refresh();}
