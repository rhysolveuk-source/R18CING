/**
 * R18CING HQ — standalone Google Apps Script, NOT the logger receiver.
 * Script properties: SPREADSHEET_ID, HQ_API_TOKEN (a new unique 32+ character secret).
 * Deploy as web app, execute as Me, access Anyone. Only token-authenticated POSTs can read.
 * The live sheet and existing logger script need no changes.
 */
const HQ_TABLES = {
  focus:["Focus Benchmarks","Series",["Week","Dates (UK)","Series","Track","Race length","Race times (UK)","My car (edit)","Practice best","Race best (clean)","Garage 61 lap (type it)","Race vs practice (s)","Practice vs G61 (s)","G61 fastest (S1)","G61 best, 2250-2750 iR","G61 drivers 2250-2750","G61 checked"],250],
  weekly:["Weekly","Week starting",["Week starting","Official races","Race laps","Practice and other laps","Race incidents","Incidents per race","Clean race laps (excl. lap 1)","Avg lap 1 places","Avg places gained","Avg fade (s)","Avg gap to winner (s)","Avg gap to P5 to P8 (s)","Avg clean lap std dev (s)","Off-tracks per race","1x offs","2x loss of control","4x contact","iRating change","Avg gap to pole (%)","Races with no quali lap","Retired races"],100],
  races:["Races","Session key",["Session key","Logged at","Date","Start time","Sim","Session type","Official","Category","Series","Race week","Track","Layout","Car","Class","iRating at start","Licence","Grid","Finish","Class grid","Class finish","Laps","Incidents","Status","Best lap (s)","Best clean lap (s)","Clean laps","Avg clean lap (s)","Std dev clean (s)","Class winner best lap (s)","Track temp (°C)","Track wetness","AI session","Lap 1 places","Places gained","Fade (s)","My race avg (s)","Winner race avg (s)","Gap to winner avg (s)","Gap to P5 to P8 avg (s)","iRating change","iRating after","SR change","Licence after","Quali lap (s)","Pace fade (s)","Fade from lap","Clear air avg (s)","Traffic avg (s)","Traffic cost (s)","Ideal lap (s)","Losing most in","Fade is in","Best sections (s)","Average sections (s)","Compared with iRating","Their avg (s)","Drivers compared","Gap to them (s)","My benchmark (s)","Avg vs benchmark (s)"],1200],
  clips:["Clips","Date saved",["Date saved","Stream / race","Timestamp","Moment","Hook","Title","Caption","TikTok","YT Shorts","IG Reels","Status","Notes","Clipper pick","Clip score","Source","Session key","Lap","Race time","Session time","Clip name","Clip status","Replay advice"],500],
  content:["Content Plan","ID",["ID","Title","Format","Platforms","Sim","Car","Track","Status","Record date","Post date","Hook","Link","Notes"],500],
  debrief:["Debrief","Episode",["Episode","Date","Sim","Car","Track","Problem","Tool used","What the data showed","Fix","Result","Linked races (date / session)","Video link","Status"],500],
  brands:["Brands","Brand",["Brand","Category","Featured in","Contact","Status","Code / affiliate link","Terms","Exclusive?","Last contact","Notes"],200],
  benchmarks:["Benchmarks","Track",["Week","Series","Car / class","Dates (UK)","Track","Pace (median best lap, 1500 to 2500 iR)","Fast (median best lap, 3000 to 4000 iR)","Alien (top split, avg of 3 fastest race laps)","Source","Date checked","Owned"],1000],
  series:["S1 2027 Series","Series",["Series","Licence","Race times (UK)","Weeks","Cars"],200],
  ownership:["My Content","Owned tracks (iRacing name, 12 Dec 2026)",["Owned tracks (iRacing name, 12 Dec 2026)","Owned cars / classes (as named in schedule)"],300]
};
const LAP_HEADERS=["Session key","Lap","Lap time (s)","Valid","Incidents","Pitted","Caution","Clean","Position","Class position","Fuel used (L)","Track temp (°C)","Towed","Off-tracks","1x offs","2x loss of control","4x contact","Other incidents","Note","Closest car ahead (s)","Closest car behind (s)","In traffic","Sections (s)"];
function reply(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);}
function doGet(){return reply({ok:false,error:"POST required"});}
function doPost(e){
  try {
    const p=PropertiesService.getScriptProperties(), body=JSON.parse(e.postData.contents);
    const secret=p.getProperty("HQ_API_TOKEN");
    if(!secret||secret.length<32||!safeEqual_(body.token,secret))return reply({ok:false,error:"Unauthorized"});
    const id=p.getProperty("SPREADSHEET_ID");
    if(!id)return reply({ok:false,error:"SPREADSHEET_ID is not configured"});
    const ss=SpreadsheetApp.openById(id);
    if(body.action==="snapshot"){
      const data={}, missing=[];
      Object.keys(HQ_TABLES).forEach(k=>{
        const [name,key,fields,limit]=HQ_TABLES[k], sh=ss.getSheetByName(name);
        if(!sh){data[k]=[];missing.push(name);return;}
        data[k]=table_(sh,key,fields,limit,k==="races"||k==="clips");
      });
      return reply({ok:true,data,missing,syncedAt:new Date().toISOString()});
    }
    if(body.action==="laps"){
      if(typeof body.key!=="string"||!body.key||body.key.length>160)return reply({ok:false,error:"Invalid session key"});
      const sh=ss.getSheetByName("Laps");
      if(!sh||sh.getLastRow()<2)return reply({ok:true,rows:[]});
      const headers=sh.getRange(1,1,1,sh.getLastColumn()).getDisplayValues()[0];
      const idx=headers.indexOf("Session key")+1;
      if(idx<1)return reply({ok:false,error:"Session key column missing"});
      // Search only the dedicated session column, then read only matching rows.
      const matches=sh.getRange(2,idx,sh.getLastRow()-1,1).createTextFinder(body.key).matchEntireCell(true).matchCase(true).useRegularExpression(false).findAll();
      const rows=matches.slice(0,1000).map(cell=>record_(headers,sh.getRange(cell.getRow(),1,1,headers.length).getDisplayValues()[0],LAP_HEADERS));
      return reply({ok:true,rows});
    }
    if(body.action==="edit")return reply(edit_(ss,body));
    return reply({ok:false,error:"Unknown action"});
  } catch(e) {console.error(String(e)); return reply({ok:false,error:"Unable to read or update spreadsheet. Check permissions and headers."});}
}
function safeEqual_(a,b){
  if(typeof a!=="string")return false;
  const x=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,a),y=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,b);
  let d=0;for(let i=0;i<x.length;i++)d|=x[i]^y[i];return d===0;
}
function record_(heads,row,fields){
  const o={}; fields.forEach(h=>{const i=heads.indexOf(h);if(i>=0)o[h]=row[i]||"";});return o;
}
function table_(sh,key,fields,limit,latest){
  if(sh.getLastRow()<2||sh.getLastColumn()<1)return [];
  const heads=sh.getRange(1,1,1,sh.getLastColumn()).getDisplayValues()[0], ci=heads.indexOf(key);
  if(ci<0)return [];
  const count=sh.getLastRow()-1;
  // Ignore prefilled checkboxes and formula-only placeholders by checking the primary key.
  const keys=sh.getRange(2,ci+1,count,1).getDisplayValues();
  let actual=[];keys.forEach((r,i)=>{if(r[0].trim())actual.push(i+2);});
  if(latest)actual=actual.slice(-limit);else actual=actual.slice(0,limit);
  if(!actual.length)return [];
  const first=actual[0],last=actual[actual.length-1];
  const values=sh.getRange(first,1,last-first+1,heads.length).getDisplayValues();
  return actual.map(n=>{
    const o=record_(heads,values[n-first],fields);o._row=n;return o;
  });
}
function edit_(ss,b){
  const editable={
    content:["ID",["Status","Title","Hook","Notes"]],
    clips:["Clip name",["Hook","Title","Caption","Status","Notes","TikTok","YT Shorts","IG Reels"]],
    debrief:["Episode",["Status","Problem","Fix","Result"]]
  };
  if(!Object.prototype.hasOwnProperty.call(editable,b.table))return {ok:false,error:"Table is read-only"};
  const [key,allow]=editable[b.table];
  if(!allow.includes(b.field)||!Number.isInteger(b.row)||b.row<2||typeof b.key!=="string"||!b.key||typeof b.previous!=="string"||typeof b.value!=="string"||b.value.length>3000)return {ok:false,error:"Invalid edit"};
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))return {ok:false,error:"Busy. Try again."};
  try{
    const sh=ss.getSheetByName(HQ_TABLES[b.table][0]);if(!sh||b.row>sh.getLastRow())return {ok:false,error:"Row not found",conflict:true};
    const h=sh.getRange(1,1,1,sh.getLastColumn()).getDisplayValues()[0], k=h.indexOf(key)+1,f=h.indexOf(b.field)+1;
    if(k<1||f<1)return {ok:false,error:"Column not found"};
    const cell=sh.getRange(b.row,f);
    if(sh.getRange(b.row,k).getDisplayValue()!==b.key||cell.getDisplayValue()!==b.previous||cell.getFormula())return {ok:false,error:"Sheet changed. Refresh before editing.",conflict:true};
    if(["TikTok","YT Shorts","IG Reels"].includes(b.field)){
      if(!["TRUE","FALSE"].includes(b.value))return {ok:false,error:"Expected TRUE or FALSE"};
      cell.setValue(b.value==="TRUE");
    } else {
      // Reject formula injection and preserve existing validation rules.
      if(/^\s*[=+@-]/.test(b.value))return {ok:false,error:"Text must not start with a formula character"};
      cell.setValue(b.value);
    }
    SpreadsheetApp.flush();return {ok:true,value:cell.getDisplayValue()};
  }finally{lock.releaseLock();}
}
