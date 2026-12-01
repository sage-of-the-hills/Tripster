/* Tripster app. Plain JavaScript, no build step. */
(function(){
"use strict";
const $ = (s, el=document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store = {get(k){try{return localStorage.getItem(k)}catch(e){return null}}, set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};

const ICON = {
  money:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/></svg>',
  weather:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3v1.5M3.5 8H5M4.8 4.8l1 1M11.2 4.8l-1 1"/><circle cx="8" cy="8" r="2.6"/><path d="M9 20h8.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.4 1.2A2.9 2.9 0 0 0 9 20z"/></svg>',
  explore:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  ext:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  chev:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M9 6l6 6-6 6"/></svg>',

  overview:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  days:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/></svg>',
  bookings:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z"/><path d="M14 7v12" stroke-dasharray="2 2"/></svg>',
  stays:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18V8M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/></svg>',
  offline:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M4 20h16"/></svg>',
  trips:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h6l2 2h8v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/></svg>',
  map:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
  copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/></svg>',
};
const TABS = [["overview","Overview"],["days","Days"],["weather","Weather"],["explore","Explore"],["bookings","Bookings"],["money","Money"]];
const STATUS = {todo:"To book", booked:"Booked", paid:"Paid", optional:"Optional", done:"Done"};

/* ---------- state ---------- */
const S = {
  trips: {},            // id -> trip
  localTrips: {},       // id -> trip (uploaded without shared storage)
  status: {},           // id -> {key: status}
  tripId: store.get("tp.trip") || null,
  tab: store.get("tp.tab") || "overview", screen: "home",
  wx: {}, alerts: {}, changes: {}, wxBusy: {}, wxErr: {}, wxPlace: null, wxDate: null, wxNight: false,
  userName: store.get("ts.name") || "", droneLimit: +(store.get("ts.drone")||10.7), alertsOn: store.get("ts.alerts")==="1",
  placeResults: null, openPlace: null, nearby: {}, confirm: null,
  day: null, hot: null, filter: "all",
  db: null, canWrite: null, downloads: null, loaded: false,
};
if (!TABS.some(t=>t[0]===S.tab)) S.tab = "overview";
try{ S.nearby=JSON.parse(store.get("ts.near")||"{}"); }catch(e){}

function trip(){ return S.trips[S.tripId] || S.localTrips[S.tripId] || null; }
function allTrips(){ return Object.assign({}, S.localTrips, S.trips); }

/* ---------- dates ---------- */
const DOW = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function pd(s){ if(!s) return null; const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/); if(!m) return null; return {y:+m[1],mo:+m[2]-1,d:+m[3],h:m[4]!=null?+m[4]:null,mi:m[5]!=null?+m[5]:null}; }
function dateObj(s){ const p=pd(s); return p? new Date(p.y,p.mo,p.d):null; }
function fmtDay(s,long){ const p=pd(s); if(!p) return ""; const dt=new Date(p.y,p.mo,p.d); return (long?DOW[dt.getDay()]+" ":"")+p.d+" "+MON[p.mo]; }
function fmtTime(s){ const p=pd(s); return p&&p.h!=null? String(p.h).padStart(2,"0")+":"+String(p.mi).padStart(2,"0"):""; }
function fmtWhen(s){ const d=fmtDay(s,true), t=fmtTime(s); return t? d+", "+t : d; }
function nights(a,b){ const A=dateObj(a),B=dateObj(b); return A&&B? Math.round((B-A)/864e5):null; }
function todayISO(){ const n=new Date(); return n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,"0")+"-"+String(n.getDate()).padStart(2,"0"); }
function money(v,cur){ if(v==null||v==="") return ""; if(typeof v!=="number") return esc(v); try{return new Intl.NumberFormat("en-GB",{style:"currency",currency:cur||"GBP"}).format(v)}catch(e){return v.toFixed(2)} }

/* ---------- status ---------- */
function statusFor(t,kind,item){ const s=(S.status[t.id]||{})[kind+":"+item.id]; return s || item.status || "todo"; }
function statusOf(kind,item){ return statusFor(trip(),kind,item); }
async function setStatus(kind,item,val){
  const t=trip(); const key=kind+":"+item.id;
  S.status[t.id] = Object.assign({}, S.status[t.id], {[key]:val});
  store.set("tp.status."+t.id, JSON.stringify(S.status[t.id]));
  // bookings, stays and travel are shared with the group; packing ticks stay personal
  if(isShared(t) && kind!=="check" && CLOUD.ready) cloudSetStatus(t,kind,item,val);
  render();
}

/* ---------- maps ---------- */
const merc = lat => Math.log(Math.tan(Math.PI/4 + lat*Math.PI/360));
function projector(t){
  const pts = Object.values(t.places||{}).filter(Boolean);
  if (t.basemap && t.basemap.bounds){
    const b=t.basemap.bounds, W=t.basemap.width||1600, H=t.basemap.height||900;
    const mN=merc(b.north), mS=merc(b.south);
    return {W,H,img:t.basemap.src, p:(lat,lon)=>[ (lon-b.west)/(b.east-b.west)*W, (mN-merc(lat))/(mN-mS)*H ]};
  }
  let w=Infinity,e=-Infinity,n=-Infinity,s=Infinity;
  pts.forEach(p=>{w=Math.min(w,p.lon);e=Math.max(e,p.lon);n=Math.max(n,p.lat);s=Math.min(s,p.lat)});
  if(!isFinite(w)){w=-1;e=1;n=1;s=-1}
  const padX=Math.max(.2,(e-w)*.12), padY=Math.max(.15,(n-s)*.12); w-=padX;e+=padX;n+=padY;s-=padY;
  const mN=merc(n), mS=merc(s), W=1600, k=W/((e-w)*Math.PI/180), H=Math.max(400,(mN-mS)*k);
  return {W,H,img:null,grid:{w,e,n,s}, p:(lat,lon)=>[ (lon-w)/(e-w)*W, (mN-merc(lat))*k ]};
}
function gmapsPlace(p){ return "https://www.google.com/maps/search/?api=1&query="+p.lat+"%2C"+p.lon; }
function gmapsDay(t,day){
  const seq=[]; day.steps.forEach(s=>{const p=t.places[s.place]; if(p&&(!seq.length||seq[seq.length-1]!==s.place)) seq.push(s.place)});
  const ll=k=>t.places[k].lat+","+t.places[k].lon;
  if(seq.length<2) return seq.length? gmapsPlace(t.places[seq[0]]):null;
  let mid=seq.slice(1,-1); if(mid.length>8){ const step=mid.length/8; mid=Array.from({length:8},(_,i)=>mid[Math.floor(i*step)]); }
  // the stops go in the path (not ?api=1 parameters), so they survive switching Google account inside Maps
  return "https://www.google.com/maps/dir/"+[seq[0],...mid,seq[seq.length-1]].map(ll).join("/")+"/data=!4m2!4m1!3e0";
}

function mapSVG(t, day, pxW){
  const P=projector(t), places=t.places||{};
  const days = day? [day] : (t.days||[]);
  const keys=new Set(); days.forEach(d=>{(d.route||[]).forEach(k=>keys.add(k)); d.steps.forEach(s=>s.place&&keys.add(s.place))});
  (t.stays||[]).forEach(s=>{ if(s.place && (!day || s.id===day.stay)) keys.add(s.place) });
  const xy=[...keys].filter(k=>places[k]).map(k=>P.p(places[k].lat,places[k].lon));
  let x0=0,y0=0,x1=P.W,y1=P.H;
  if(xy.length){ x0=Math.min(...xy.map(a=>a[0])); x1=Math.max(...xy.map(a=>a[0])); y0=Math.min(...xy.map(a=>a[1])); y1=Math.max(...xy.map(a=>a[1])); }
  let w=Math.max(x1-x0, P.W*.18), h=Math.max(y1-y0, P.H*.14);
  const cx=(x0+x1)/2, cy=(y0+y1)/2; w*=1.35; h*=1.45;
  const aspect=1.7; if(w/h<aspect) w=h*aspect; else h=w/aspect;
  w=Math.min(w,P.W); h=Math.min(h,P.H);
  let vx=Math.min(Math.max(cx-w/2,0),P.W-w), vy=Math.min(Math.max(cy-h/2,0),P.H-h);
  const k=w/(pxW||S.mapPx||700); // map units per screen pixel, so marks keep a fixed on-screen size
  const parts=[];
  if(P.img) parts.push(`<image href="${esc(P.img)}" x="0" y="0" width="${P.W}" height="${P.H}" preserveAspectRatio="none"/>`);
  else {
    parts.push(`<rect x="0" y="0" width="${P.W}" height="${P.H}" fill="var(--map-water)"/>`);
    const g=P.grid, stepLon=niceStep(g.e-g.w), stepLat=niceStep(g.n-g.s);
    for(let lo=Math.ceil(g.w/stepLon)*stepLon; lo<g.e; lo+=stepLon){const [x]=P.p(g.s,lo); parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${P.H}" stroke="var(--line)" stroke-width="${k}"/>`);}
    for(let la=Math.ceil(g.s/stepLat)*stepLat; la<g.n; la+=stepLat){const [,y]=P.p(la,g.w); parts.push(`<line x1="0" y1="${y}" x2="${P.W}" y2="${y}" stroke="var(--line)" stroke-width="${k}"/>`);}
  }
  days.forEach(d=>{
    const route=(d.route&&d.route.length? d.route : d.steps.map(s=>s.place)).filter(k=>places[k]);
    if(route.length>1){ const pts=route.map(r=>P.p(places[r].lat,places[r].lon).map(v=>v.toFixed(1)).join(",")).join(" ");
      parts.push(`<polyline points="${pts}" fill="none" stroke="#fff" stroke-width="${7*k}" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/>`);
      parts.push(`<polyline points="${pts}" fill="none" stroke="${esc(d.color||"#0B5F73")}" stroke-width="${4*k}" stroke-linejoin="round" stroke-linecap="round"/>`); }
  });
  // stays
  (t.stays||[]).forEach(s=>{ const p=places[s.place]; if(!p||(day&&s.id!==day.stay&&!day.steps.some(st=>st.place===s.place))) return; const [x,y]=P.p(p.lat,p.lon);
    parts.push(`<path d="${starPath(x,y,13*k)}" fill="#F2B200" stroke="#13212B" stroke-width="${1.6*k}"/>`);
    { const L=x>vx+w*0.62; parts.push(`<text class="maplabel" x="${L?x-16*k:x+16*k}" y="${y-10*k}" text-anchor="${L?"end":"start"}" style="font-size:${13*k}px;stroke-width:${3.5*k}px">${esc(s.name)}</text>`); } });
  // numbered stops for a day
  if(day){ let n=0; const seen={};
    day.steps.forEach((s,i)=>{ const p=places[s.place]; if(!p||isStay(t,s.place)) return; if(seen[s.place]==null){ seen[s.place]=++n; } });
    Object.entries(seen).forEach(([key,num])=>{ const p=places[key]; const [x,y]=P.p(p.lat,p.lon); const hot=S.hot===key, mb=isMaybe(day,key), col=esc(day.color||"#0B5F73");
      parts.push(mb? `<g data-key="${esc(key)}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="${(hot?15:12)*k}" fill="#fff" stroke="${col}" stroke-width="${2.5*k}" stroke-dasharray="${4*k} ${2.5*k}"/><text x="${x}" y="${y+4.5*k}" text-anchor="middle" style="font:700 ${12*k}px var(--body)" fill="${col}">${num}</text></g>`
        : `<g data-key="${esc(key)}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="${(hot?15:12)*k}" fill="${col}" stroke="#fff" stroke-width="${2.5*k}"/><text x="${x}" y="${y+4.5*k}" text-anchor="middle" style="font:700 ${12*k}px var(--body)" fill="#fff">${num}</text></g>`);
      if(!p.waypoint){ const L=x>vx+w*0.62; parts.push(`<text class="maplabel" x="${L?x-18*k:x+16*k}" y="${y+4*k}" text-anchor="${L?"end":"start"}" style="font-size:${12.5*k}px;stroke-width:${3.5*k}px${mb?";font-style:italic":""}">${esc(p.name)}${mb?" (maybe)":""}</text>`); } });
  }
  return `<svg viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" role="img" aria-label="Map of ${day?esc(day.title):"the whole trip"}">${parts.join("")}</svg>`;
}
function niceStep(span){ const raw=span/6, mag=Math.pow(10,Math.floor(Math.log10(raw))); return [1,2,5,10].map(m=>m*mag).find(v=>v>=raw)||raw; }
function starPath(cx,cy,r){ let d=""; for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, rr=i%2?r*.45:r; d+=(i?"L":"M")+(cx+rr*Math.cos(a)).toFixed(1)+","+(cy+rr*Math.sin(a)).toFixed(1);} return d+"Z"; }
function isStay(t,key){ return (t.stays||[]).some(s=>s.place===key); }
// A stop is a "maybe" when every step at that place is marked "maybe": true. Maybes are drawn hollow and dashed.
function isMaybe(day,key){ const st=day.steps.filter(s=>s.place===key); return st.length>0&&st.every(s=>s.maybe); }

/* ---------- real maps ----------
   The day map is drawn with MapLibre (kept inside the app) from OpenFreeMap's free OpenStreetMap
   tiles. "Save maps for offline" downloads the whole trip area plus a corridor along every day's
   roads into this device, so the map, the route and the blue location dot all work with no signal. */
const OFM="https://tiles.openfreemap.org", OFM_STYLE=OFM+"/styles/liberty", MAPS_CACHE="tripster-maps";
const GL={lib:null,loading:null,map:null,el:null,loaded:false,want:null,key:"",hot:null,markers:[],failed:false};
function webglOK(){ try{ const c=document.createElement("canvas"); return !!(c.getContext("webgl2")||c.getContext("webgl")); }catch(e){ return false; } }
function loadGL(){
  if(GL.lib) return Promise.resolve(GL.lib);
  if(GL.loading) return GL.loading;
  GL.loading=new Promise((res,rej)=>{
    if(!document.querySelector("link[data-gl]")){ const l=document.createElement("link"); l.rel="stylesheet"; l.href="vendor/maplibre-gl.css"; l.dataset.gl="1"; document.head.appendChild(l); }
    const s=document.createElement("script"); s.src="vendor/maplibre-gl.js"; s.onload=()=>window.maplibregl? res(GL.lib=window.maplibregl) : rej(new Error("map library missing")); s.onerror=rej; document.head.appendChild(s);
  });
  GL.loading.catch(()=>{ GL.failed=true; GL.loading=null; });
  return GL.loading;
}
function hashStr(s){ let h=5381; for(let i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))|0; return (h>>>0).toString(36); }
function kmLL(a,b){ /* [lon,lat] pairs */ const r=Math.PI/180, dLat=(b[1]-a[1])*r, dLon=(b[0]-a[0])*r; const h=Math.sin(dLat/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dLon/2)**2; return 12742*Math.asin(Math.sqrt(h)); }
function daySeq(t,day){ const P=t.places||{}; const r=(day.route&&day.route.length? day.route : day.steps.map(s=>s.place)).filter(k=>P[k]); return r.filter((k,i)=>i===0||k!==r[i-1]); }
function straightLine(t,day){ return daySeq(t,day).map(k=>[t.places[k].lon,t.places[k].lat]); }
function roadKey(t,day){ return "tp.road."+hashStr(straightLine(t,day).map(p=>p[0].toFixed(4)+","+p[1].toFixed(4)).join(";")); }
function simplifyLine(pts,tol){ // Douglas–Peucker, so a day's road fits comfortably on the device
  if(pts.length<3) return pts; const keep=new Uint8Array(pts.length); keep[0]=keep[pts.length-1]=1; const stack=[[0,pts.length-1]];
  while(stack.length){ const [a,b]=stack.pop(); let best=0, idx=-1; const [x1,y1]=pts[a],[x2,y2]=pts[b], dx=x2-x1, dy=y2-y1, L=dx*dx+dy*dy;
    for(let i=a+1;i<b;i++){ const [x,y]=pts[i]; let u=L? ((x-x1)*dx+(y-y1)*dy)/L : 0; u=Math.max(0,Math.min(1,u)); const ex=x1+u*dx-x, ey=y1+u*dy-y, d=ex*ex+ey*ey; if(d>best){best=d;idx=i;} }
    if(idx>=0&&best>tol*tol){ keep[idx]=1; stack.push([a,idx],[idx,b]); } }
  return pts.filter((_,i)=>keep[i]);
}
/* The real driving route for a day (from the free OSRM router), saved on the device once fetched.
   Days with a flight or ferry leg keep straight lines. */
async function fetchRoad(t,day){
  const line=straightLine(t,day); if(line.length<2) return null;
  const key=roadKey(t,day), hit=loadJSON(key); if(hit) return hit.length? hit : null;
  for(let i=1;i<line.length;i++) if(kmLL(line[i-1],line[i])>400) return null;
  if(!navigator.onLine) return null;
  try{
    const ctl=new AbortController(), tm=setTimeout(()=>ctl.abort(),15000);
    const r=await fetch("https://router.project-osrm.org/route/v1/driving/"+line.map(p=>p[0].toFixed(5)+","+p[1].toFixed(5)).join("%3B")+"?overview=full&geometries=geojson",{signal:ctl.signal});
    clearTimeout(tm); if(!r.ok) return null;
    const j=await r.json(), g=j.routes&&j.routes[0]; if(!g||!g.geometry) return null;
    let straight=0; for(let i=1;i<line.length;i++) straight+=kmLL(line[i-1],line[i]);
    if(g.distance/1000>straight*4+40){ saveJSON(key,[]); return null; } // the router went somewhere odd
    const pts=simplifyLine(g.geometry.coordinates,0.00012).map(p=>[+p[0].toFixed(5),+p[1].toFixed(5)]);
    saveJSON(key,pts); return pts;
  }catch(e){ return null; }
}
function dayLine(t,day){ const r=loadJSON(roadKey(t,day)); return r&&r.length? r : straightLine(t,day); }

function mountDayMap(){
  const slot=$("#glslot"); if(!slot||GL.failed) return;
  if(!webglOK()){ GL.failed=true; return; }
  loadGL().then(()=>{ const s=$("#glslot"); const t=trip(); const day=t&&(t.days||[]).find(d=>d.date===S.day); if(s&&day) showDayMap(t,day,s); }).catch(()=>{});
  { const t=trip(); const day=t&&(t.days||[]).find(d=>d.date===S.day); if(day) svcSync(t,day); }
}
function showDayMap(t,day,slot){
  const ml=GL.lib, box=slot.closest(".mapbox");
  if(!GL.el){ GL.el=document.createElement("div"); GL.el.className="glmap"; }
  if(GL.el.parentNode!==slot) slot.appendChild(GL.el);
  box.classList.add("gl-on");
  GL.want={t,day};
  if(!GL.map){
    try{
      const touch=matchMedia("(pointer:coarse)").matches;
      GL.map=new ml.Map({container:GL.el, style:OFM_STYLE, center:[0,20], zoom:1, maxZoom:17, attributionControl:{compact:true}, cooperativeGestures:touch, fadeDuration:0});
    }catch(e){ GL.failed=true; box.classList.remove("gl-on"); return; }
    const m=GL.map;
    m.addControl(new ml.NavigationControl({showCompass:false}),"top-right");
    m.addControl(new ml.GeolocateControl({positionOptions:{enableHighAccuracy:true},trackUserLocation:true,showUserLocation:true,fitBoundsOptions:{maxZoom:14}}),"top-right");
    const fs=new ml.FullscreenControl(); m.addControl(fs,"top-right");
    // full screen is for using the map on the road: one finger pans there
    fs.on("fullscreenstart",()=>{ if(m.cooperativeGestures.isEnabled()) { GL.coop=true; m.cooperativeGestures.disable(); } });
    fs.on("fullscreenend",()=>{ if(GL.coop) m.cooperativeGestures.enable(); });
    m.addControl(new ml.ScaleControl({unit:"metric"}),"bottom-left");
    m.on("load",()=>{ GL.loaded=true; const at=GL.el.querySelector(".maplibregl-ctrl-attrib"); if(at){ at.classList.remove("maplibregl-compact-show"); at.removeAttribute("open"); } drawDay(); });
    m.on("error",()=>{}); // a missing tile with no signal is expected, not an error to show
  }
  requestAnimationFrame(()=>{ GL.map&&GL.map.resize(); });
  if(GL.loaded) drawDay();
}
function drawDay(){
  const m=GL.map, w=GL.want; if(!m||!w||!GL.loaded) return;
  const {t,day}=w, P=t.places||{}, color=day.color||"#0B5F73";
  if(!m.getSource("route")){
    m.addSource("route",{type:"geojson",data:{type:"FeatureCollection",features:[]}});
    m.addLayer({id:"route-casing",type:"line",source:"route",layout:{"line-join":"round","line-cap":"round"},paint:{"line-color":"#fff","line-width":8,"line-opacity":.9}});
    m.addLayer({id:"route-line",type:"line",source:"route",layout:{"line-join":"round","line-cap":"round"},paint:{"line-color":color,"line-width":4.5}});
  }
  const key=t.id+"|"+day.date+"|"+daySeq(t,day).join(",")+"|"+day.steps.map(s=>(s.place||"")+(s.maybe?"?":"")).join(",")+"|"+color+"|"+(t.stays||[]).map(s=>s.place).join(",");
  const setLine=pts=>m.getSource("route").setData({type:"Feature",geometry:{type:"LineString",coordinates:pts.length>1?pts:[]},properties:{}});
  if(key!==GL.key){
    GL.key=key; GL.hot=null;
    setLine(dayLine(t,day)); m.setPaintProperty("route-line","line-color",color);
    if(!loadJSON(roadKey(t,day))) fetchRoad(t,day).then(r=>{ if(r&&GL.key===key){ setLine(r); S.svcRev=(S.svcRev||0)+1; if(S.tab==="days") render(); } });
    GL.markers.forEach(mk=>mk.remove()); GL.markers=[];
    const add=(key,html,cls)=>{ const p=P[key]; const el=document.createElement("div"); el.className="glpin "+cls; el.dataset.key=key; el.innerHTML=html; GL.markers.push(new GL.lib.Marker({element:el,anchor:"center"}).setLngLat([p.lon,p.lat]).addTo(m)); };
    const pts=[];
    (t.stays||[]).forEach(s=>{ const p=P[s.place]; if(!p||(s.id!==day.stay&&!day.steps.some(st=>st.place===s.place))) return; pts.push([p.lon,p.lat]); add(s.place,`<i aria-hidden="true">★</i><span>${esc(s.name)}</span>`,"stay"); });
    let n=0; const seen={};
    day.steps.forEach(s=>{ const p=P[s.place]; if(!p||isStay(t,s.place)||seen[s.place]) return; seen[s.place]=++n; pts.push([p.lon,p.lat]);
      const mb=isMaybe(day,s.place);
      add(s.place,`<b style="${mb?`color:${esc(color)};border-color:${esc(color)}`:`background:${esc(color)}`}">${n}</b>${p.waypoint?"":`<span>${esc(p.name)}${mb?" <em>(maybe)</em>":""}</span>`}`,mb?"stop maybe":"stop"); });
    if(pts.length){ const b=new GL.lib.LngLatBounds(pts[0],pts[0]); pts.forEach(p=>b.extend(p)); dayLine(t,day).forEach(p=>b.extend(p));
      m.fitBounds(b,{padding:{top:45,bottom:50,left:40,right:70},maxZoom:12,animate:false}); }
  }
  const sk=key+"|"+(S.svcRev||0)+"|"+JSON.stringify(SVC_ON);
  if(sk!==GL.svcKey){ GL.svcKey=sk; drawSvc(t,day); }
  if(S.hot!==GL.hot){ GL.hot=S.hot;
    GL.markers.forEach(mk=>mk.getElement().classList.toggle("hot",mk.getElement().dataset.key===S.hot));
    const p=S.hot&&P[S.hot]; if(p) m.easeTo({center:[p.lon,p.lat],zoom:Math.max(m.getZoom(),11),duration:600}); }
}


/* ---- fuel, groceries and food along the day ----
   Two sources: the trip file's own "services" (hand-picked, with notes, always available) and
   OpenStreetMap places found along the day's road, fetched once and kept on the device. */
const SVC_KIND={fuel:{label:"Fuel",icon:"⛽",color:"#D9640F"},grocery:{label:"Groceries",icon:"🛒",color:"#1B8A3A"},food:{label:"Food",icon:"🍴",color:"#7B3FA0"}};
const SVC_ON=Object.assign({fuel:true,grocery:true,food:true},loadJSON("tp.svcon")||{});
function svcKey(t,day){ return "tp.svc."+hashStr(straightLine(t,day).map(p=>p[0].toFixed(3)+","+p[1].toFixed(3)).join(";")); }
function nearLine(pt,line){ // km from a [lon,lat] point to the day's line, and how far along the drive that is
  let best=1e9, at=0, acc=0;
  for(let i=0;i<line.length;i++){ if(i) acc+=kmLL(line[i-1],line[i]); const d=kmLL(line[i],pt); if(d<best){best=d;at=acc;} }
  if(line.length>1) for(let i=1;i<line.length;i++){ const a=line[i-1], b=line[i], seg=kmLL(a,b); if(seg<1) continue; const n=Math.ceil(seg/0.5);
    for(let k=1;k<n;k++){ const q=[a[0]+(b[0]-a[0])*k/n, a[1]+(b[1]-a[1])*k/n], d=kmLL(q,pt); if(d<best){best=d;} } }
  return {d:best,at};
}
function dayStops(t,day){ const P=t.places||{}, seen=new Set(); return day.steps.map(s=>s.place).filter(k=>P[k]&&!P[k].waypoint&&!seen.has(k)&&seen.add(k)).map(k=>[P[k].lon,P[k].lat]); }
function svcKind(tags){ if(tags.amenity==="fuel") return "fuel"; if(tags.shop==="supermarket"||tags.shop==="convenience") return "grocery"; if(/^(restaurant|cafe|fast_food)$/.test(tags.amenity||"")) return "food"; return null; }
async function fetchServices(t,day,force){
  const key=svcKey(t,day), hit=loadJSON(key);
  if(hit&&!force&&Date.now()-hit.at<21*864e5) return hit;
  if(!navigator.onLine) return hit;
  const line=(await fetchRoad(t,day))||dayLine(t,day), stops=dayStops(t,day); if(!line.length) return hit;
  let w=180,e=-180,n=-90,so=90; line.concat(stops).forEach(p=>{w=Math.min(w,p[0]);e=Math.max(e,p[0]);n=Math.max(n,p[1]);so=Math.min(so,p[1]);});
  w-=.03;e+=.03;n+=.02;so-=.02;
  let along;
  if((e-w)*(n-so)<=2.5){ const bb=`(${so.toFixed(4)},${w.toFixed(4)},${n.toFixed(4)},${e.toFixed(4)})`; along=`nwr${bb}[amenity=fuel];nwr${bb}[shop~"^(supermarket|convenience)$"];`; }
  else { let pts=[line[0]], acc=0; const step=Math.max(3,line.reduce((s,p,i)=>i?s+kmLL(line[i-1],p):0,0)/70);
    for(let i=1;i<line.length;i++){ acc+=kmLL(line[i-1],line[i]); if(acc>=step){pts.push(line[i]);acc=0;} } pts.push(line[line.length-1]);
    const poly=pts.map(p=>p[1].toFixed(4)+","+p[0].toFixed(4)).join(","); along=`nwr(around:1500,${poly})[amenity=fuel];nwr(around:1500,${poly})[shop~"^(supermarket|convenience)$"];`; }
  const food=stops.slice(0,40).map(p=>`nwr(around:600,${p[1].toFixed(5)},${p[0].toFixed(5)})[amenity~"^(restaurant|cafe|fast_food)$"];`).join("");
  try{
    const j=await overpass(`[out:json][timeout:60];(${along}${food});out tags center;`);
    const seen=new Set(), items=[];
    (j.elements||[]).forEach(x=>{ const g=x.tags||{}, kind=svcKind(g); if(!kind) return; const lat=x.lat??(x.center&&x.center.lat), lon=x.lon??(x.center&&x.center.lon); if(lat==null) return;
      const name=g.name||g.brand||(kind==="fuel"?"Fuel station":""); if(!name) return;
      const id=kind+name+lat.toFixed(3)+lon.toFixed(3); if(seen.has(id)) return; seen.add(id);
      const pt=[lon,lat];
      if(kind==="food"){ if(!stops.some(s=>kmLL(s,pt)<=0.7)) return; }
      else { const lim=g.shop==="convenience"?0.8:1.5; if(nearLine(pt,line).d>lim) return; }
      items.push([kind,name,+lat.toFixed(5),+lon.toFixed(5),g.opening_hours||"",g.brand&&g.brand!==name?g.brand:(g.cuisine||"").replace(/;/g,", ").replace(/_/g," "),g.website||g["contact:website"]||"",g.phone||g["contact:phone"]||"",g.shop==="convenience"?1:0]); });
    const rec={at:Date.now(),items}; saveJSON(key,rec); return rec;
  }catch(err){ return hit; }
}
function daySvc(t,day){
  const line=dayLine(t,day), stops=dayStops(t,day), out=[];
  const onDay=s=>Array.isArray(s.days)&&s.days.length? s.days.includes(day.date) : (nearLine([s.lon,s.lat],line).d<=2||stops.some(p=>kmLL(p,[s.lon,s.lat])<=1));
  (t.services||[]).forEach(s=>{ if(!SVC_KIND[s.kind]||!isFinite(s.lat)||!isFinite(s.lon)||!onDay(s)) return;
    out.push({kind:s.kind,name:s.name,lat:+s.lat,lon:+s.lon,hours:s.hours||"",extra:s.brand||s.cuisine||"",url:s.url||"",phone:s.phone||"",note:s.note||"",pick:true}); });
  const rec=loadJSON(svcKey(t,day));
  if(rec) rec.items.forEach(a=>{ const [kind,name,lat,lon,hours,extra,url,phone,conv]=a;
    if(out.some(o=>o.pick&&o.kind===kind&&kmLL([o.lon,o.lat],[lon,lat])<0.12)) return;
    out.push({kind,name,lat,lon,hours,extra,url,phone,conv:!!conv}); });
  out.forEach(o=>{ const r=nearLine([o.lon,o.lat],line); o.at=r.at; o.off=r.d; });
  return {items:out.sort((a,b)=>a.at-b.at), fetched:rec&&rec.at};
}
function svcSync(t,day){ // fetch in the background, then redraw
  const key=svcKey(t,day); if(S.svcBusy===key) return;
  const rec=loadJSON(key); if(rec&&Date.now()-rec.at<21*864e5) return;
  if(!navigator.onLine) return;
  S.svcBusy=key; fetchServices(t,day).finally(()=>{ S.svcBusy=null; S.svcRev=(S.svcRev||0)+1; if(S.tab==="days") render(); });
}
function svcPopup(o){
  const k=SVC_KIND[o.kind];
  return `<div class="svcpop"><b>${k.icon} ${esc(o.name)}</b>${o.pick?` <span class="svcpick">Trip pick</span>`:""}
    <div class="small">${esc(k.label)}${o.extra?" · "+esc(o.extra):""}${o.conv?" · small shop":""}</div>
    ${o.hours?`<div class="small">Hours: ${esc(o.hours)}</div>`:""}${o.note?`<div class="small">${esc(o.note)}</div>`:""}
    <div class="svclinks"><a href="${gmapsTo(o)}" target="_blank" rel="noopener">Directions</a>${o.url&&/^https?:\/\//.test(o.url)?`<a href="${esc(o.url)}" target="_blank" rel="noopener">Website</a>`:""}${o.phone?`<a href="tel:${esc(o.phone.replace(/[^+\d]/g,""))}">Call</a>`:""}</div></div>`;
}
function drawSvc(t,day){
  const m=GL.map; if(!m||!GL.loaded) return;
  const {items}=daySvc(t,day);
  const fc={type:"FeatureCollection",features:items.filter(o=>SVC_ON[o.kind]).map((o,i)=>({type:"Feature",id:i,properties:{i,kind:o.kind,name:o.name,pick:o.pick?1:0},geometry:{type:"Point",coordinates:[o.lon,o.lat]}}))};
  GL.svc=items.filter(o=>SVC_ON[o.kind]);
  if(!m.getSource("svc")){
    m.addSource("svc",{type:"geojson",data:fc});
    const col=["match",["get","kind"],"fuel",SVC_KIND.fuel.color,"grocery",SVC_KIND.grocery.color,SVC_KIND.food.color];
    m.addLayer({id:"svc-dot",type:"circle",source:"svc",paint:{"circle-color":col,"circle-radius":["interpolate",["linear"],["zoom"],6,["case",["==",["get","pick"],1],5,3],12,["case",["==",["get","pick"],1],8,6]],"circle-stroke-color":["case",["==",["get","pick"],1],"#13212B","#fff"],"circle-stroke-width":["case",["==",["get","pick"],1],2.5,1.5]}});
    m.addLayer({id:"svc-label",type:"symbol",source:"svc",minzoom:11.5,layout:{"text-field":["get","name"],"text-font":["Noto Sans Regular"],"text-size":11,"text-offset":[0,1.1],"text-anchor":"top","text-optional":true},paint:{"text-color":col,"text-halo-color":"#fff","text-halo-width":1.5}});
    m.on("click","svc-dot",ev=>{ const f=ev.features&&ev.features[0]; const o=f&&GL.svc[f.properties.i]; if(!o) return;
      new GL.lib.Popup({closeButton:true,maxWidth:"260px",offset:8}).setLngLat([o.lon,o.lat]).setHTML(svcPopup(o)).addTo(m); });
    m.on("mouseenter","svc-dot",()=>m.getCanvas().style.cursor="pointer"); m.on("mouseleave","svc-dot",()=>m.getCanvas().style.cursor="");
  } else m.getSource("svc").setData(fc);
}
function svcBlock(t,day){
  const {items,fetched}=daySvc(t,day), busy=S.svcBusy===svcKey(t,day);
  const count=k=>items.filter(o=>o.kind===k).length;
  const chips=Object.entries(SVC_KIND).map(([k,v])=>`<button class="chip svcchip" data-svc="${k}" aria-pressed="${SVC_ON[k]}" style="--c:${v.color}"><i></i>${v.icon} ${v.label} <span class="muted">${count(k)}</span></button>`).join("");
  const fuel=items.filter(o=>o.kind==="fuel"&&o.off<=2).sort((a,b)=>a.at-b.at);
  let gap=null; for(let i=1;i<fuel.length;i++){ const g=fuel[i].at-fuel[i-1].at; if(!gap||g>gap.km) gap={km:g,a:fuel[i-1],b:fuel[i]}; }
  const row=o=>`<li><span class="svcd" style="background:${SVC_KIND[o.kind].color}"></span><span><strong>${esc(o.name)}</strong>${o.pick?` <span class="svcpick">Trip pick</span>`:""}${o.extra?` <span class="muted">· ${esc(o.extra)}</span>`:""}
     <div class="small">${o.at>0.5?`About ${Math.round(o.at)} km into the drive`:"At the start"}${o.off>0.4?`, ${o.off.toFixed(1)} km off the road`:""}${o.hours?` · ${esc(o.hours)}`:""}</div>${o.note?`<div class="small">${esc(o.note)}</div>`:""}</span>
     <a class="small" href="${gmapsTo(o)}" target="_blank" rel="noopener">Map</a></li>`;
  const group=k=>{ const list=items.filter(o=>o.kind===k&&(k!=="grocery"||!o.conv||o.pick)); const conv=items.filter(o=>o.kind===k&&o.conv&&!o.pick);
    return list.length||conv.length? `<h4>${SVC_KIND[k].icon} ${SVC_KIND[k].label}</h4><ol class="svclist">${list.map(row).join("")}</ol>${conv.length?`<details><summary class="small">Small shops (${conv.length})</summary><ol class="svclist">${conv.map(row).join("")}</ol></details>`:""}` : ""; };
  return `<div class="svcbar"><div class="chips">${chips}</div>
    <details class="svcbox"><summary><strong>Fuel, groceries and food along today's route</strong> <span class="small muted">${items.length? items.length+" places":busy?"Looking…":"Nothing found yet"}</span></summary>
    ${gap&&gap.km>=60?`<p class="svcwarn">Longest stretch without fuel: about ${Math.round(gap.km)} km, between ${esc(gap.a.name)} and ${esc(gap.b.name)}. Fill up before it.</p>`:""}
    ${t.servicesNote?`<p class="small">${esc(t.servicesNote)}</p>`:""}
    ${group("fuel")}${group("grocery")}${group("food")}
    <p class="small muted" style="margin:8px 0 4px">${fetched?`From OpenStreetMap, checked ${esc(new Date(fetched).toLocaleDateString("en-GB",{day:"numeric",month:"short"}))}. Saved on this device for use without signal.`:busy?"Looking up places along the road…":navigator.onLine?"":"Connect once to look up places along the road."} Hours can differ on holidays. <button class="linkbtn" data-svc-refresh>Refresh</button></p></details></div>`;
}

/* ---- taking a day (or the whole trip) into Google Maps on any account ----
   Google Maps can't receive a route from another app, but Google My Maps imports KML files.
   An imported map shows in the Google Maps app under Saved > Maps, and can be shared with other accounts. */
function gmapsTo(o){ return "https://www.google.com/maps/dir/?api=1&destination="+o.lat+"%2C"+o.lon; }
function kmlEsc(v){ return String(v==null?"":v).replace(/[<>&'"]/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;","'":"&apos;",'"':"&quot;"}[c])); }
function kmlColor(hex,a){ const h=/^#?[0-9a-f]{6}$/i.test(hex||"")? hex.replace("#","") : "0B5F73"; return (a||"ff")+h.slice(4,6)+h.slice(2,4)+h.slice(0,2); }
function kmlDay(t,day){
  const P=t.places||{}, col=day.color||"#0B5F73", sid="d"+day.date.replace(/-/g,"");
  let n=0; const num={}, out=[];
  day.steps.forEach(s=>{ const p=P[s.place]; if(!p||p.waypoint||num[s.place]!=null) return; num[s.place]=isStay(t,s.place)?"★":++n; });
  Object.keys(num).forEach(k=>{ const p=P[k], steps=day.steps.filter(s=>s.place===k);
    const desc=steps.map(s=>`${s.time?s.time+" ":""}${s.title}${s.maybe?" (maybe)":""}${s.note?"\n"+s.note:""}${s.next?"\nThen: "+s.next:""}`).join("\n\n");
    out.push(`<Placemark><name>${kmlEsc((num[k]==="★"?"★ ":num[k]+". ")+p.name)}</name><description>${kmlEsc(desc)}</description><styleUrl>#${sid}p</styleUrl><Point><coordinates>${p.lon},${p.lat},0</coordinates></Point></Placemark>`); });
  const line=dayLine(t,day);
  if(line.length>1) out.push(`<Placemark><name>${kmlEsc(fmtDay(day.date,true)+" route")}</name><description>${kmlEsc(day.title)}</description><styleUrl>#${sid}l</styleUrl><LineString><tessellate>1</tessellate><coordinates>${line.map(p=>p[0]+","+p[1]+",0").join(" ")}</coordinates></LineString></Placemark>`);
  daySvc(t,day).items.filter(o=>o.pick).forEach(o=>{ const k=SVC_KIND[o.kind];
    out.push(`<Placemark><name>${kmlEsc(k.icon+" "+o.name)}</name><description>${kmlEsc([k.label+(o.extra?" · "+o.extra:""),o.hours&&"Hours: "+o.hours,o.note,o.url].filter(Boolean).join("\n"))}</description><styleUrl>#svc${o.kind}</styleUrl><Point><coordinates>${o.lon},${o.lat},0</coordinates></Point></Placemark>`); });
  const styles=`<Style id="${sid}p"><IconStyle><color>${kmlColor(col)}</color><Icon><href>https://maps.google.com/mapfiles/kml/paddle/wht-blank.png</href></Icon></IconStyle></Style><Style id="${sid}l"><LineStyle><color>${kmlColor(col)}</color><width>5</width></LineStyle></Style>`;
  return {styles, body:`<Folder><name>${kmlEsc(fmtDay(day.date,true)+": "+day.title)}</name>${out.join("")}</Folder>`};
}
async function exportKML(t,which){
  const days=which==="all"? (t.days||[]) : (t.days||[]).filter(d=>d.date===which); if(!days.length) return;
  toast("Preparing the map file…");
  for(const d of days){ try{ await fetchRoad(t,d); }catch(e){} }
  const parts=days.map(d=>kmlDay(t,d));
  const svcStyles=Object.entries(SVC_KIND).map(([k,v])=>`<Style id="svc${k}"><IconStyle><color>${kmlColor(v.color)}</color><scale>0.8</scale><Icon><href>https://maps.google.com/mapfiles/kml/shapes/${k==="fuel"?"gas_stations":k==="grocery"?"grocery":"dining"}.png</href></Icon></IconStyle></Style>`).join("");
  const name=which==="all"? t.title : t.title+" · "+fmtDay(days[0].date,true);
  const kml=`<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${kmlEsc(name)}</name>${parts.map(p=>p.styles).join("")}${svcStyles}${parts.map(p=>p.body).join("")}</Document></kml>`;
  const file=(t.id||"trip")+(which==="all"?"":"-"+which)+".kml";
  const blob=new Blob([kml],{type:"application/vnd.google-earth.kml+xml"});
  try{ const f=new File([blob],file,{type:blob.type}); if(navigator.canShare&&navigator.canShare({files:[f]})&&matchMedia("(pointer:coarse)").matches){ await navigator.share({files:[f],title:name}); return; } }catch(e){ if(e&&e.name==="AbortError") return; }
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=file; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();},1500);
  toast("Saved "+file);
}
function gExportPanel(t,day){
  if(!S.gexp) return "";
  return `<div class="card gacct"><h4 style="margin:0 0 4px">Put this trip in Google Maps, on any Google account</h4>
   <p class="small" style="margin:0 0 8px">Download a map file, then import it into Google My Maps while signed in to the account you want. It then shows in the Google Maps app under <strong>Saved → Maps</strong>, with the stops, the road and your fuel and food picks. From My Maps you can also share it with your other accounts.</p>
   <div class="row"><button class="btn primary" data-kml="${esc(day.date)}">${ICON.map} This day (.kml)</button><button class="btn" data-kml="all">Whole trip (.kml)</button><button class="btn" data-copy-day>Copy the day's Google Maps link</button></div>
   <ol class="steps small" style="margin:10px 0 0"><li>On a computer, open <a href="https://www.google.com/maps/d/" target="_blank" rel="noopener">mymaps.google.com</a> and check the account (top right) is the one you want.</li><li><strong>Create a new map</strong>, then under <em>Untitled layer</em> click <strong>Import</strong> and choose the file.</li><li>For one layer per day, add a layer and import each day's file. A map holds up to 10 layers.</li><li>To share with another account: <strong>Share</strong> in My Maps, then add that email.</li><li>On the phone: Google Maps → <strong>Saved</strong> → <strong>Maps</strong>. Tap a stop for directions.</li></ol>
   <p class="small muted" style="margin:8px 0 0">The day's link has no account in it, so you can also copy it and open it in any browser or profile signed in to another account.</p></div>`;
}


/* ---- live map: one day full screen, with where you are right now ----
   GPS works with no signal; the map tiles come from "Save maps for offline". */
const LIVE={watch:null,pos:null,err:null,follow:true,me:null,wake:null,target:null,done:loadJSON("tp.livedone")||{}};
function liveDays(t){ return t.days||[]; }
function liveDefaultDay(t){ const today=todayISO(), d=liveDays(t); return (d.find(x=>x.date===today)||d.find(x=>x.date===S.day)||d[0]||{}).date; }
function liveStops(t,day){
  const P=t.places||{}, seen=new Set(), out=[]; let n=0;
  day.steps.forEach(s=>{ const p=P[s.place]; if(!p||p.waypoint||seen.has(s.place)) return; seen.add(s.place);
    const stay=isStay(t,s.place); out.push({key:s.place,name:p.name,lat:p.lat,lon:p.lon,time:s.time||"",title:s.title,maybe:isMaybe(day,s.place),n:stay?"★":++n}); });
  return out;
}
function liveNext(t,day){
  const stops=liveStops(t,day); if(!stops.length) return null;
  if(LIVE.target){ const f=stops.find(s=>s.key===LIVE.target); if(f) return f; }
  const done=LIVE.done[day.date]||{}; let last=-1;
  stops.forEach((s,i)=>{ if(done[s.key]) last=i; });
  // the next stop is the first one after the furthest you've reached today
  return stops.slice(last+1).find(s=>!done[s.key]&&!(last<0&&s.n==="★"&&stops.indexOf(s)===0)) || stops[stops.length-1];
}
function liveDist(t,day,stop){
  if(!LIVE.pos) return null;
  const me=[LIVE.pos.lon,LIVE.pos.lat], to=[stop.lon,stop.lat], straight=kmLL(me,to);
  const line=dayLine(t,day); let km=straight;
  if(line.length>1){ const a=nearLine(me,line), b=nearLine(to,line); if(a.d<1.5&&b.d<1.5&&b.at>a.at) km=Math.max(straight,b.at-a.at+a.d+b.d); else km=straight*1.3; }
  const speed=km<3?25:km<20?50:70;
  return {km, min:Math.round(km/speed*60)};
}
function fmtKm(km){ return km<1? Math.round(km*1000/10)*10+" m" : km<10? km.toFixed(1)+" km" : Math.round(km)+" km"; }
function fmtMin(m){ return m<60? m+" min" : Math.floor(m/60)+" h "+String(m%60).padStart(2,"0"); }
function viewLive(t){
  const date=S.liveDay||liveDefaultDay(t), day=liveDays(t).find(d=>d.date===date)||liveDays(t)[0];
  if(!day) return `<div class="empty">This trip has no days yet.</div>`;
  S.liveDay=day.date; S.day=day.date;
  const today=todayISO();
  return `<div class="live">
    <div class="livebar">
      <button class="back" data-live-close aria-label="Close the live map">${ICON.back}<span>Days</span></button>
      <div class="livedays" role="tablist">${liveDays(t).map(d=>`<button class="chip${d.date===today?" today":""}" role="tab" data-live-day="${esc(d.date)}" aria-pressed="${d.date===day.date}">${esc(fmtDay(d.date,true))}</button>`).join("")}</div>
      ${"wakeLock" in navigator?`<button class="chip" data-live-wake aria-pressed="${!!LIVE.wake}" title="Keep the screen on while you drive">${LIVE.wake?"Screen stays on":"Keep screen on"}</button>`:""}
    </div>
    <div class="mapbox livebox" id="mapbox"><div class="glslot" id="glslot"></div>
      <div class="livectl"><button class="btn${LIVE.follow?" primary":""}" data-live-follow aria-pressed="${LIVE.follow}">${LIVE.follow?"Following you":"Follow me"}</button><button class="btn" data-live-fit>Whole day</button></div>
    </div>
    <div class="livepanel" id="livepanel">${livePanel(t,day)}</div>
  </div>`;
}
function livePanel(t,day){
  const stops=liveStops(t,day), next=liveNext(t,day), done=LIVE.done[day.date]||{};
  const gps = LIVE.err? `<span class="livegps off">${esc(LIVE.err)}</span>`
    : LIVE.pos? `<span class="livegps on">GPS ±${Math.round(LIVE.pos.acc)} m${LIVE.pos.speed!=null&&LIVE.pos.speed>1?` · ${Math.round(LIVE.pos.speed*3.6)} km/h`:""}${navigator.onLine?"":" · offline"}</span>`
    : `<span class="livegps">Finding your location…</span>`;
  const d=next&&liveDist(t,day,next);
  const head = next? `<div class="livenext"><div><div class="small muted">${LIVE.target?"Going to":"Next stop"}${next.time?` · planned ${esc(next.time)}`:""}</div>
      <strong>${esc(String(next.n))}. ${esc(next.name)}</strong>${d?`<div class="livedist">${fmtKm(d.km)} · about ${fmtMin(d.min)}</div>`:""}</div>
      <a class="btn primary" href="${gmapsTo(next)}" target="_blank" rel="noopener">${ICON.map} Navigate</a></div>` : "";
  const chips=stops.map(s=>{ const dd=liveDist(t,day,s); return `<button class="livestop${done[s.key]?" done":""}${next&&next.key===s.key?" on":""}" data-live-stop="${esc(s.key)}"><b>${esc(String(s.n))}</b><span>${esc(s.name)}${s.maybe?" <em>(maybe)</em>":""}</span><small>${s.time?esc(s.time):""}${dd?(s.time?" · ":"")+fmtKm(dd.km):""}</small></button>`; }).join("");
  return `<div class="livehead">${gps}<span class="small muted">${esc(fmtDay(day.date,true))}: ${esc(day.title||"")}</span></div>${head}<div class="livestops">${chips}</div>`;
}
function paintLive(){ const t=trip(), el=$("#livepanel"); if(!t||!el||S.screen!=="live") return; const day=liveDays(t).find(d=>d.date===S.liveDay); if(day) el.innerHTML=livePanel(t,day); }
function liveMe(){
  const m=GL.map; if(!m||!GL.loaded||!LIVE.pos) return;
  const ll=[LIVE.pos.lon,LIVE.pos.lat];
  if(!LIVE.me){ const el=document.createElement("div"); el.className="liveme"; el.innerHTML='<i class="acc"></i><i class="dot"></i><i class="dir"></i>'; el.style.zIndex=5; LIVE.me=new GL.lib.Marker({element:el,anchor:"center",rotationAlignment:"map"}).setLngLat(ll).addTo(m); }
  else { LIVE.me.setLngLat(ll); if(!LIVE.me.getElement().isConnected) LIVE.me.addTo(m); }
  const el=LIVE.me.getElement(), hd=LIVE.pos.heading;
  el.classList.toggle("hashead", hd!=null&&!isNaN(hd)&&LIVE.pos.speed>1); if(hd!=null&&!isNaN(hd)) LIVE.me.setRotation(hd);
  const mpp=156543.03*Math.cos(LIVE.pos.lat*Math.PI/180)/Math.pow(2,m.getZoom()); el.style.setProperty("--acc",Math.min(300,Math.max(18,2*LIVE.pos.acc/mpp))+"px");
  if(LIVE.follow) m.easeTo({center:ll,zoom:Math.max(m.getZoom(),13),duration:600});
}
function liveStart(){
  if(LIVE.watch!=null||!("geolocation" in navigator)){ if(!("geolocation" in navigator)) LIVE.err="This device can't share its location."; return; }
  LIVE.watch=navigator.geolocation.watchPosition(p=>{
    const c=p.coords; LIVE.err=null; LIVE.pos={lat:c.latitude,lon:c.longitude,acc:c.accuracy,speed:c.speed,heading:c.heading,at:p.timestamp};
    const t=trip(), day=t&&liveDays(t).find(d=>d.date===S.liveDay);
    if(day){ const done=LIVE.done[day.date]=LIVE.done[day.date]||{}; liveStops(t,day).forEach(s=>{ if(kmLL([c.longitude,c.latitude],[s.lon,s.lat])<0.35){ done[s.key]=1; if(LIVE.target===s.key) LIVE.target=null; } }); saveJSON("tp.livedone",LIVE.done); }
    liveMe(); paintLive();
  },e=>{ LIVE.err=e.code===1?"Location is off for Tripster: allow it in your browser or phone settings.":"Can't get a GPS fix yet. Keep the phone where it can see the sky."; paintLive(); },
  {enableHighAccuracy:true,maximumAge:3000,timeout:20000});
}
function liveStop(){ if(LIVE.watch!=null){ navigator.geolocation.clearWatch(LIVE.watch); LIVE.watch=null; } if(LIVE.me){ LIVE.me.remove(); LIVE.me=null; } if(LIVE.wake){ try{LIVE.wake.release();}catch(e){} LIVE.wake=null; } }
async function liveWake(){
  if(LIVE.wake){ try{ await LIVE.wake.release(); }catch(e){} LIVE.wake=null; return; }
  try{ LIVE.wake=await navigator.wakeLock.request("screen"); LIVE.wake.addEventListener("release",()=>{ if(S.screen!=="live") LIVE.wake=null; }); }catch(e){ toast("This phone won't keep the screen on from here."); }
}
document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible"&&S.screen==="live"&&LIVE.wake&&LIVE.wake.released){ LIVE.wake=null; liveWake().then(()=>render()); } });
function mountLive(){
  const slot=$("#glslot"); if(!slot) return;
  if(GL.failed||!webglOK()){ GL.failed=true; slot.innerHTML=`<p class="small" style="padding:16px">This browser can't draw the live map. The stops below still show how far away they are.</p>`; liveStart(); return; }
  const t=trip(), day=t&&liveDays(t).find(d=>d.date===S.liveDay); if(!day) return;
  const chip=$('.livedays [aria-pressed="true"]'); if(chip) chip.scrollIntoView({inline:"center",block:"nearest"});
  loadGL().then(()=>{ const s=$("#glslot"); if(!s) return; const fresh=!GL.map; showDayMap(t,day,s);
    const m=GL.map; if(!m) return;
    if(m.cooperativeGestures.isEnabled()){ GL.coopLive=true; m.cooperativeGestures.disable(); }
    if(!GL.liveHooked){ GL.liveHooked=true; m.on("dragstart",()=>{ if(S.screen==="live"&&LIVE.follow){ LIVE.follow=false; const b=$("[data-live-follow]"); if(b){ b.classList.remove("primary"); b.setAttribute("aria-pressed","false"); b.textContent="Follow me"; } } }); m.on("load",liveMe); }
    requestAnimationFrame(()=>{ m.resize(); liveMe(); });
  }).catch(()=>{});
  svcSync(t,day); liveStart();
}
function liveLeave(){
  liveStop(); if(GL.map&&GL.coopLive){ GL.map.cooperativeGestures.enable(); GL.coopLive=false; }
}

/* ---- saving maps on the device ---- */
function lon2x(lon,z){ return Math.floor((lon+180)/360*2**z); }
function lat2y(lat,z){ const r=Math.max(-85,Math.min(85,lat))*Math.PI/180; return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z); }
function tileKey(z,x,y){ return OFM+"/planet/_/"+z+"/"+x+"/"+y+".pbf"; } // same key the service worker uses, whatever this week's tile version
function mapSig(t){ return hashStr(JSON.stringify([Object.values(t.places||{}).map(p=>[p.lat,p.lon]),(t.days||[]).map(d=>daySeq(t,d))])); }
function mapsRecord(t){ return loadJSON("tp.maps."+t.id); }
async function planMaps(t){
  const P=Object.values(t.places||{}).filter(p=>isFinite(p.lat)&&isFinite(p.lon)); if(!P.length) return {tiles:[],raster:[]};
  const lines=[]; for(const d of t.days||[]){ const r=await fetchRoad(t,d); if(r) lines.push(r); else { const s=straightLine(t,d); for(let i=1;i<s.length;i++) if(kmLL(s[i-1],s[i])<=150) lines.push([s[i-1],s[i]]); } }
  const lats=P.map(p=>p.lat), lons=P.map(p=>p.lon);
  const n=Math.max(...lats)+.3, s=Math.min(...lats)-.3, w=Math.min(...lons)-.5, e=Math.max(...lons)+.5;
  const box=z=>[lon2x(w,z),lat2y(n,z),lon2x(e,z),lat2y(s,z)], count=z=>{ const [x0,y0,x1,y1]=box(z); return (x1-x0+1)*(y1-y0+1); };
  let top=10; while(top>4&&count(top)>1500) top--;
  const set=new Set(), raster=[];
  const add=(z,x,y)=>{ const N=2**z; if(y<0||y>=N) return; set.add(z+"/"+(((x%N)+N)%N)+"/"+y); };
  for(let z=0;z<=top;z++){ const [x0,y0,x1,y1]=box(z); for(let x=x0;x<=x1;x++) for(let y=y0;y<=y1;y++){ add(z,x,y); if(z<=6) raster.push(OFM+"/natural_earth/ne2sr/"+z+"/"+x+"/"+y+".png"); } }
  for(let z=top+1;z<=14;z++){
    lines.forEach(g=>{ for(let i=1;i<g.length;i++){ const a=g[i-1], b=g[i], steps=Math.max(1,Math.ceil(Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))*2**z/360*3));
      for(let k=0;k<=steps;k++){ const x=lon2x(a[0]+(b[0]-a[0])*k/steps,z), y=lat2y(a[1]+(b[1]-a[1])*k/steps,z); for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++) add(z,x+dx,y+dy); } } });
    const rad=z<=12?1:z===13?2:3;
    P.forEach(p=>{ const x=lon2x(p.lon,z), y=lat2y(p.lat,z); for(let dx=-rad;dx<=rad;dx++) for(let dy=-rad;dy<=rad;dy++) add(z,x+dx,y+dy); });
  }
  return {tiles:[...set],raster};
}
function fmtMB(b){ return b>=1e6? (b/1e6).toFixed(b>=1e7?0:1)+" MB" : Math.max(1,Math.round(b/1e3))+" KB"; }
async function saveMaps(t){
  if(S.mapDl&&S.mapDl.running) return;
  if(!navigator.onLine){ toast("Connect to the internet (Wi-Fi is best) to save maps."); return; }
  if(!window.caches){ toast("This browser can't save maps for offline."); return; }
  const dl=S.mapDl={trip:t.id,running:true,done:0,total:0,bytes:0,fail:0,phase:"Working out the area…"}; render();
  try{
    if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{});
    const cache=await caches.open(MAPS_CACHE);
    const get=async(url,key)=>{ const r=await fetch(url,{cache:"no-store"}); if(!r.ok) throw new Error(r.status); const b=await r.blob(); await cache.put(key||url,new Response(b,{headers:{"content-type":r.headers.get("content-type")||"application/octet-stream"}})); dl.bytes+=b.size; return b; };
    const style=JSON.parse(await (await get(OFM_STYLE)).text());
    const src=style.sources&&style.sources.openmaptiles, tj=JSON.parse(await (await get(src.url)).text()), tileURL=tj.tiles[0];
    const extras=[];
    (Array.isArray(style.sprite)? style.sprite.map(s=>s.url) : [style.sprite]).filter(Boolean).forEach(u=>[".json",".png","@2x.json","@2x.png"].forEach(x=>extras.push(u+x)));
    const stacks=new Set(); style.layers.forEach(l=>{ const f=l.layout&&l.layout["text-font"]; if(Array.isArray(f)&&f.every(x=>typeof x==="string")) stacks.add(f.join(",")); });
    stacks.forEach(st=>["0-255","256-511","8192-8447"].forEach(r=>extras.push(style.glyphs.replace("{fontstack}",st.split(",").map(encodeURIComponent).join(",")).replace("{range}",r))));
    const plan=await planMaps(t);
    dl.phase="Saving fuel, groceries and food along the route"; paintDl();
    for(const d of t.days||[]){ if(dl.cancel) break; await fetchServices(t,d); }
    S.svcRev=(S.svcRev||0)+1;
    const jobs=[...extras.map(u=>({url:u})), ...plan.raster.map(u=>({url:u})), ...plan.tiles.map(k=>{ const [z,x,y]=k.split("/"); return {url:tileURL.replace("{z}",z).replace("{x}",x).replace("{y}",y), key:tileKey(z,x,y)}; })];
    dl.total=jobs.length; dl.phase="Saving maps"; paintDl();
    let i=0;
    const worker=async()=>{ while(i<jobs.length&&!dl.cancel){ const j=jobs[i++];
      try{ if(!(await cache.match(j.key||j.url))) await get(j.url,j.key); }catch(e){ dl.fail++; }
      dl.done++; if(dl.done%25===0) paintDl(); } };
    await Promise.all(Array.from({length:6},worker));
    if(dl.cancel){ dl.running=false; S.mapDl=null; toast("Stopped. The maps saved so far stay on this device."); render(); return; }
    const prev=mapsRecord(t);
    saveJSON("tp.maps."+t.id,{at:Date.now(),tiles:plan.tiles.length,bytes:(prev&&prev.bytes||0)+dl.bytes,sig:mapSig(t),fail:dl.fail});
    dl.running=false; S.mapDl=null;
    toast(dl.fail? `Maps saved, but ${dl.fail} pieces didn't download. Tap Save again on Wi-Fi to fill the gaps.` : "Maps saved. They now work with no signal.");
  }catch(e){ dl.running=false; S.mapDl=null; toast("Couldn't reach the map service. Try again on Wi-Fi."); }
  render();
}
function paintDl(){ const d=S.mapDl; if(!d) return; document.querySelectorAll("[data-mapdl]").forEach(el=>{ const pct=d.total? Math.round(d.done/d.total*100):0;
  el.innerHTML=`<span>${esc(d.phase)}${d.total?` · ${pct}% · ${fmtMB(d.bytes)}`:""}</span><span class="dlbar"><i style="width:${pct}%"></i></span><button class="linkbtn" data-maps-cancel>Stop</button>`; }); }
function mapsStatus(t,compact){
  const d=S.mapDl;
  if(d&&d.running&&d.trip===t.id) return `<div class="mapdl" data-mapdl></div>`;
  const r=mapsRecord(t);
  if(!r) return compact? `<span>Not saved for use without signal yet.</span> <button class="linkbtn" data-maps-save>Save maps for offline</button>` : "";
  const stale=r.sig!==mapSig(t);
  if(stale) return `<span>The plan changed since the maps were saved.</span> <button class="linkbtn" data-maps-save>Update offline maps</button>`;
  return `<span>${ICON.offline} Saved for offline ${esc(new Date(r.at).toLocaleDateString("en-GB",{day:"numeric",month:"short"}))}${r.bytes?` · ${fmtMB(r.bytes)}`:""}. The blue dot shows where you are, even with no signal.</span>`;
}

/* ---------- daylight ---------- */
function mins(hm){ if(!hm||!/^\d{1,2}:\d{2}/.test(hm)) return null; const [h,m]=hm.split(":").map(Number); return h*60+m; }
function lightColor(t,time){ const m=mins(time); const dl=t.daylight; if(m==null||!dl) return null; const up=mins(dl.sunrise), dn=mins(dl.sunset);
  if(m>=up&&m<=dn) return "var(--day-light)"; if(m>=up-60&&m<=dn+60) return "var(--day-twi)"; return "var(--day-dark)"; }

/* ---------- render ---------- */
function renderTabs(){
  $("#tabs").innerHTML = TABS.map(([id,label])=>`<button role="tab" id="tab-${id}" aria-selected="${S.tab===id}" data-tab="${id}">${ICON[id]}<span>${label}</span></button>`).join("");
}
const LOGO='<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0B5F73"/><path d="M6 23c4-1 5-6 9-6s5 3 9-1" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1 4"/><path d="M23 5a5 5 0 0 1 5 5c0 4-5 9-5 9s-5-5-5-9a5 5 0 0 1 5-5z" fill="#F2B200"/><circle cx="23" cy="10" r="1.8" fill="#0B5F73"/></svg>';
function netPill(){ return `<span class="netpill ${navigator.onLine?"on":""}" title="${navigator.onLine?"Online":"Offline: trips, maps and saved forecasts still work"}"><i></i>${navigator.onLine?"Online":"Offline"}</span>`; }
function renderHeader(){
  const top=$("#top"), t=trip();
  if(S.screen==="live"){ top.innerHTML=""; return; }
  if(S.screen==="reset"){ top.innerHTML=`<div class="brandbar"><button class="back" data-home>${ICON.back}<span>Tripster</span></button>${netPill()}</div>`; return; }
  if(S.screen==="story"){ top.innerHTML=`<div class="brandbar"><button class="back" data-home>${ICON.back}<span>Tripster</span></button>${netPill()}</div>`; return; }
  if(S.screen==="record"){ top.innerHTML=`<div class="brandbar"><button class="back" data-home>${ICON.back}<span>All trips</span></button>${netPill()}</div>`; return; }
  if(S.screen==="builder"){ top.innerHTML=`<div class="brandbar"><button class="back" data-home>${ICON.back}<span>All trips</span></button>${netPill()}</div>`; return; }
  if(S.screen==="home"||!t){ top.innerHTML=`<div class="brandbar"><span class="brand">${LOGO}<span>Tripster</span></span>${netPill()}</div>`; return; }
  const n=nights(t.start,t.end);
  top.innerHTML=`<div class="brandbar"><button class="back" data-home>${ICON.back}<span>All trips</span></button>${netPill()}</div>
    <h1>${esc(t.title)}</h1>
    <div class="trip-meta">${[`<span class="mono">${esc(fmtDay(t.start,true))} – ${esc(fmtDay(t.end,true))} ${pd(t.end)?pd(t.end).y:""}</span>`, n!=null?`<span>${n} nights</span>`:"", (t.travellers||[]).length?`<span>${esc(t.travellers.join(", "))}</span>`:""].filter(Boolean).join("")}</div>`;
}
// Redraws keep whatever someone is typing (live updates can arrive mid-sentence).
function keepTyping(fn){
  const v=$("#view"), saved={}; const act=document.activeElement; let focusId=null, sel=null;
  v.querySelectorAll("input[id],textarea[id],select[id]").forEach(el=>{ if(el.type==="checkbox"||el.type==="radio"||el.type==="file") return; if(el.value!==el.defaultValue) saved[el.id]=el.value; });
  const boxes={}; v.querySelectorAll('input[type="checkbox"][name]').forEach(el=>{ if(el.checked!==el.defaultChecked) boxes[el.name+"="+el.value]=el.checked; });
  if(act&&act.id&&v.contains(act)){ focusId=act.id; try{ sel=[act.selectionStart,act.selectionEnd]; }catch(e){} }
  fn();
  Object.entries(saved).forEach(([id,val])=>{ const el=document.getElementById(id); if(el&&el.type!=="file") el.value=val; });
  v.querySelectorAll('input[type="checkbox"][name]').forEach(el=>{ const k=el.name+"="+el.value; if(k in boxes) el.checked=boxes[k]; });
  if(focusId){ const el=document.getElementById(focusId); if(el){ el.focus({preventScroll:true}); try{ if(sel&&sel[0]!=null) el.setSelectionRange(sel[0],sel[1]); }catch(e){} } }
}
function render(){ if(S._rendering){ S._again=true; return; } S._rendering=true; try{ keepTyping(renderNow); } finally{ S._rendering=false; } if(S._again){ S._again=false; render(); } }
function renderNow(){
  renderHeader();
  const t=trip(), v=$("#view"), tabs=$("#tabs");
  if(S.screen==="builder"){ tabs.hidden=true; document.body.classList.add("home"); v.innerHTML=viewBuilder(); return; }
  if(S.screen==="record"){ tabs.hidden=true; document.body.classList.add("home"); v.innerHTML=viewRecord(); return; }
  if(S.screen==="story"){ tabs.hidden=true; document.body.classList.add("home"); v.innerHTML=viewStory(); return; }
  if(S.screen==="reset"){ tabs.hidden=true; document.body.classList.add("home"); v.innerHTML=viewReset(); return; }
  if(S.screen==="live"&&t){ tabs.hidden=true; document.body.classList.add("home","livemode"); v.innerHTML=viewLive(t); mountLive(); return; }
  document.body.classList.remove("livemode");
  if(S.screen==="home"||!t){ S.screen="home"; tabs.hidden=true; document.body.classList.add("home"); v.innerHTML=viewHome(); return; }
  tabs.hidden=false; document.body.classList.remove("home"); renderTabs();
  const views={overview:viewOverview,days:viewDays,weather:viewWeather,explore:viewExplore,bookings:viewBookings,money:viewMoney,offline:viewOffline};
  ensureTripSub(t);
  if(!views[S.tab]) S.tab="overview";
  v.innerHTML=views[S.tab](t);
  if(S.tab==="days"){ sizeMap(); mountDayMap(); const t=trip(), day=t&&(t.days||[]).find(d=>d.date===S.day); if(day) svcSync(t,day); }
  if(S.mapDl) paintDl();
  if(S.tab==="money") setTimeout(expEachText,0);
  if(S.tab==="overview"||S.tab==="explore") setTimeout(()=>ensureLocal(t),0);
}
function emptyState(){ return `<div class="empty">No trip open.</div>`; }

function viewOverview(t){
  const today=todayISO(), start=dateObj(t.start), now=dateObj(today);
  const toGo = start? Math.round((start-now)/864e5) : null;
  const bks=(t.bookings||[]), todo=bks.filter(b=>statusOf("booking",b)==="todo");
  const trans=(t.transport||[]), car=trans.find(x=>x.kind==="car");
  const stays=(t.stays||[]), staysTodo=stays.filter(s=>statusOf("stay",s)==="todo");
  const checks=(t.checklist||[]), checksDone=checks.filter(c=>statusOf("check",c)==="done").length;
  const todayDay=(t.days||[]).find(d=>d.date===today);
  const cost=stays.reduce((a,s)=>a+(typeof s.cost==="number"?s.cost:0),0);
  const sorted=[...todo].sort((a,b)=>(a.bookBy||a.date||"9999").localeCompare(b.bookBy||b.date||"9999"));
  let countdown;
  if(toGo>0) countdown=`<div class="count">${toGo}</div><div class="muted">days to go</div>`;
  else if(todayDay||(today>=t.start&&today<=t.end)) countdown=`<div class="count">Today</div><div class="muted">${todayDay?esc(todayDay.title):"You're on the trip"}</div>`;
  else countdown=`<div class="count">Done</div><div class="muted">This trip has finished</div>`;
  return `
  ${t.tagline?`<p style="max-width:65ch;margin:0 0 16px">${esc(t.tagline)}</p>`:""}
  ${!Object.keys(t.places||{}).length&&!(t.days||[]).some(d=>d.steps.length)?`<div class="card emptytrip" style="margin:0 0 14px"><h3 style="margin:0 0 4px">No places yet</h3><p class="small" style="margin:0 0 10px">Pick a few and Tripster will spread them across your ${(t.days||[]).length} days.</p><button class="btn primary" data-b-fill="${esc(t.id)}">Choose places</button></div>`:""}

  ${alertsCard(t,true)}${liveSummary(t)}
  <div class="grid cols-2" style="margin-bottom:14px">${peopleCard(t)}${activityCard(t)}</div>
  <div class="hero2">
    <div class="card">${countdown}
      <div class="stats" style="margin-top:16px">
        <div class="stat"><b class="mono">${todo.length}</b><span class="small muted">bookings to make</span></div>
        <div class="stat"><b class="mono">${stays.length-staysTodo.length}/${stays.length}</b><span class="small muted">stays booked</span></div>
        <div class="stat"><b>${car? `<span class="pill s-${statusOf("transport",car)}">${STATUS[statusOf("transport",car)]}</span>`:"–"}</b><span class="small muted">car hire</span></div>
        ${checks.length?`<div class="stat"><b class="mono">${checksDone}/${checks.length}</b><span class="small muted">packed</span></div>`:""}
      </div>
    </div>
    <div class="card">
      <div class="spread"><h3>Book next</h3><button class="btn" data-go="bookings">All bookings</button></div>
      ${sorted.length? `<ul class="next-list" style="margin-top:10px">${sorted.slice(0,5).map(b=>`<li><span><strong>${esc(b.title)}</strong><br><span class="small muted">${esc([fmtDay(b.date,true),b.time].filter(Boolean).join(", "))}</span></span><span class="row" style="gap:8px;flex-wrap:nowrap"><span class="small ${b.bookBy&&b.bookBy<=today?"":"muted"}" style="${b.bookBy&&b.bookBy<=today?"color:var(--bad);font-weight:700":""}">${b.bookBy?"Book by "+esc(fmtDay(b.bookBy)):"No deadline"}</span>${bookLink(t,b,"btn sm")}</span></li>`).join("")}</ul>`
        : `<p class="muted">Everything is booked.</p>`}
    </div>
  </div>
  ${todayDay?`<div class="section-head"><h2>Today: ${esc(todayDay.title)}</h2><button class="btn primary" data-day="${esc(todayDay.date)}">Open today</button></div>`:""}
  <div class="section-head"><h2>Day by day</h2><span class="small muted">Tap a day for its map and timings</span></div>
  <div class="grid cols-3">${(t.days||[]).map(d=>`<button class="card" data-day="${esc(d.date)}" style="text-align:left;cursor:pointer;border-top:5px solid ${esc(d.color||"var(--accent)")}">
     <div class="eyebrow">${esc(fmtDay(d.date,true))}</div><h3 style="margin:4px 0">${esc(d.title)}</h3>
     <div class="small muted">${esc(d.steps.filter(s=>!isStay(t,s.place)).map(s=>t.places[s.place]&&!t.places[s.place].waypoint?t.places[s.place].name:s.title).filter((v,i,a)=>a.indexOf(v)===i).slice(0,6).join(" · "))}</div>
     ${d.stay?`<div class="small" style="margin-top:6px">Night: ${esc((stays.find(s=>s.id===d.stay)||{}).name||d.stay)}</div>`:""}</button>`).join("")}</div>
  ${stays.length?`<div class="section-head"><h2>Where you're sleeping</h2>${cost?`<span class="mono small muted">Stays total ${money(cost,t.currency)}</span>`:""}</div>
  <div class="grid cols-3">${stays.map(s=>`<div class="card stripe ${statusOf("stay",s)}"><div class="spread"><h3>${esc(s.name)}</h3><span class="pill s-${statusOf("stay",s)}">${STATUS[statusOf("stay",s)]}</span></div><div class="small mono muted">${esc(fmtDay(s.checkIn,true))} → ${esc(fmtDay(s.checkOut,true))}</div></div>`).join("")}</div>`:""}
  ${extrasBlock(t)}
  ${(t.notes||[]).length?`<div class="section-head"><h2>Good to know</h2></div><div class="grid cols-2">${t.notes.map(n=>`<div class="card"><h3>${esc(n.title)}</h3><p style="margin:0">${esc(n.body)}</p></div>`).join("")}</div>`:""}
  ${(t.links||[]).filter(l=>!(liveOn(t)&&/umferdin|vedur\.is|safetravel/i.test(l.url))).length?`<div class="row" style="margin-top:14px">${t.links.filter(l=>!(liveOn(t)&&/umferdin|vedur\.is|safetravel/i.test(l.url))).map(l=>`<a class="btn" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)}</a>`).join("")}</div>`:""}
  ${getAroundBlock(t)}
  ${appsBlock(t)}
  <div class="section-head"><h2>Share and offline</h2></div>
  <p class="small" style="margin:0 0 8px"><strong>Share trip story</strong> sends a link showing what you did and where you went: the days, the places and a map. Nothing else goes in it: no bookings, addresses, references, costs, expenses or people. To plan together, add people with their emails instead (People, above).</p>
  <div class="row"><button class="btn primary" data-share-link>Share trip story</button><button class="btn" data-go="offline">Offline maps</button></div>
  <details style="margin-top:10px"><summary class="small" style="cursor:pointer;font-weight:700">Full copies (everything, including bookings and addresses)</summary>
  <div class="row" style="margin-top:8px"><button class="btn" data-save="json">Export full trip file</button><button class="btn" data-save="html">Full one-page copy</button></div></details>
   ${sourceOf(t.id)==="bundle"||isShared(t)?"":`<div class="row" style="margin-top:10px"><button class="btn" data-remove-trip="${esc(t.id)}">${S.confirm==="trip:"+t.id?"Tap again to remove":"Remove from this device"}</button></div>`}`;
}

function viewDays(t){
  const days=t.days||[];
  if(!days.length) return `<div class="empty">This trip has no day plans yet.</div>`;
  if(!S.day || !days.some(d=>d.date===S.day)) S.day = (days.find(d=>d.date===todayISO())||days[0]).date;
  const day=days.find(d=>d.date===S.day), idx=days.indexOf(day);
  const stay=(t.stays||[]).find(s=>s.id===day.stay);
  const bk=day.steps.map(s=>s.booking).filter(Boolean).map(id=>(t.bookings||[]).find(b=>b.id===id)||(t.transport||[]).find(b=>b.id===id)).filter(Boolean);
  let n=0; const num={}; day.steps.forEach(s=>{ if(t.places[s.place]&&!isStay(t,s.place)&&num[s.place]==null) num[s.place]=++n; });
  const link=gmapsDay(t,day);
  return `
  <div class="daypicker" role="group" aria-label="Choose a day">${days.map(d=>`<button data-day="${esc(d.date)}" aria-pressed="${d.date===S.day}"><i style="background:${esc(d.color||"var(--accent)")}"></i>${esc(fmtDay(d.date,true))}</button>`).join("")}</div>
  <div class="dayview">
    <div><div class="mapbox" id="mapbox">${mapSVG(t,day)}<div class="glslot" id="glslot"></div><div class="mapnote"><span class="svgonly">Numbers follow the day's order. Stars are where you sleep. Dashed circles are maybes. Lines are simplified, not exact roads.</span><span class="glonly">${mapsStatus(t,true)}</span></div></div>
      ${svcBlock(t,day)}
      <div class="row" style="margin-top:10px"><button class="btn primary" data-live-open>${ICON.map} Live map</button>${link?`<a class="btn" href="${link}" target="_blank" rel="noopener">${ICON.map} Open the day in Google Maps</a>`:""}<button class="btn" data-gexp aria-expanded="${!!S.gexp}">Export to Google Maps</button><button class="btn" data-go="offline">${ICON.offline} Offline maps</button></div>
      ${gExportPanel(t,day)}
    </div>
    <div class="card" style="padding:14px 14px 6px">
      <div class="eyebrow" style="color:${esc(day.color||"var(--accent)")}">${esc(fmtDay(day.date,true))}</div>
      <h2 style="margin:2px 0 8px">${esc(day.title)}</h2>
      ${bk.length?`<div class="row" style="margin-bottom:6px">${bk.map(b=>{const kind=(t.transport||[]).includes(b)?"transport":"booking"; const st=statusOf(kind,b); return st==="todo"? `<a class="pill s-${st}" title="To book: open the booking page" href="${esc(bookHref(t,b))}" target="_blank" rel="noopener">${esc(b.title)}${b.time?" "+esc(b.time):""} · Book ${ICON.ext}</a>` : `<span class="pill s-${st}" title="${esc(STATUS[st])}">${esc(b.title)}${b.time?" "+esc(b.time):""}</span>`}).join("")}</div>`:""}
      ${stay?`<div class="small" style="margin-bottom:6px">Night: <strong>${esc(stay.name)}</strong></div>`:""}
      ${dayWx(t,day)}
      <ol class="timeline">${day.steps.map((s,si)=>{ const p=t.places[s.place]; const st=p&&isStay(t,s.place); const lc=lightColor(t,s.time); const leg=legHref(t,day,si);
        const col=esc(day.color||"var(--accent)");
        return `<li data-key="${esc(s.place||"")}" class="${S.hot&&S.hot===s.place?"hot":""}${s.maybe?" maybe":""}"><span class="t">${esc(s.time||"")}</span>
          <span><span class="n ${st?"star":""}" style="${s.maybe&&!st?`color:${col};border-color:${col}`:`background:${col}`}">${st?"★":(num[s.place]||"·")}</span></span>
          <span><span class="what">${esc(s.title)}</span>${s.maybe?` <span class="pill s-optional maybepill">Maybe</span>`:""}${s.note?`<div class="small">${esc(s.note)}</div>`:""}${s.next?`<div class="leg">Then: ${esc(s.next.charAt(0).toLowerCase()+s.next.slice(1))}${leg?` <a class="small" href="${esc(leg)}" target="_blank" rel="noopener">Directions</a>`:""}</div>`:""}
          ${stepWx(t,day.date,s)}
          ${lc?`<div class="light" style="background:${lc}"></div>`:""}
          ${p&&!p.waypoint?`<a class="small" href="${gmapsPlace(p)}" target="_blank" rel="noopener">Map</a>`:""}</span></li>`; }).join("")}</ol>
      ${t.daylight?`<div class="daylight-key"><span><i style="background:var(--day-light)"></i>Daylight ${esc(t.daylight.sunrise)}–${esc(t.daylight.sunset)}</span><span><i style="background:var(--day-twi)"></i>Twilight</span><span><i style="background:var(--day-dark)"></i>Dark</span></div>`:""}
      <div class="row" style="justify-content:space-between;margin:12px 0 8px">
        <button class="btn" ${idx<=0?"disabled":""} data-day="${idx>0?esc(days[idx-1].date):""}">← ${idx>0?esc(fmtDay(days[idx-1].date,true)):"Previous"}</button>
        <button class="btn" ${idx>=days.length-1?"disabled":""} data-day="${idx<days.length-1?esc(days[idx+1].date):""}">${idx<days.length-1?esc(fmtDay(days[idx+1].date,true)):"Next"} →</button>
      </div>
    </div>
  </div>`;
}
function sizeMap(){
  const box=$("#mapbox"); if(!box) return; const px=box.clientWidth; if(!px) return;
  if(Math.abs(px-(S.mapPx||0))>8){ S.mapPx=px; const t=trip(), day=(t.days||[]).find(d=>d.date===S.day), svg=box.querySelector(":scope > svg"); if(svg) svg.outerHTML=mapSVG(t,day,px); }
}

function viewBookings(t){
  const items=[...(t.bookings||[]).map(b=>({kind:"booking",b})), ...(t.transport||[]).filter(x=>x.kind==="car"||statusOf("transport",x)==="todo").map(b=>({kind:"transport",b}))];
  const f=S.filter, today=todayISO();
  const shown=items.filter(({kind,b})=>f==="all"||statusOf(kind,b)===f||(f==="booked"&&statusOf(kind,b)==="paid"));
  shown.sort((x,y)=>{ const o={todo:0,optional:1,booked:2,paid:2}; return (o[statusOf(x.kind,x.b)]-o[statusOf(y.kind,y.b)]) || (x.b.date||x.b.at||"9").localeCompare(y.b.date||y.b.at||"9"); });
  const counts={all:items.length,todo:0,booked:0,optional:0}; items.forEach(({kind,b})=>{const s=statusOf(kind,b); if(s==="paid") counts.booked++; else counts[s]=(counts[s]||0)+1;});
  const ro=readOnlyNote(t);
  return `<div class="spread"><div class="filters seg" role="group" aria-label="Filter bookings">${[["all","All"],["todo","To book"],["booked","Booked"],["optional","Optional"]].map(([k,l])=>`<button data-filter="${k}" aria-pressed="${f===k}">${l} <span class="mono">${counts[k]||0}</span></button>`).join("")}</div>${ro}</div>
  <div class="grid cols-2" style="margin-top:14px">${shown.map(({kind,b})=>bookingCard(t,kind,b,today)).join("")||`<div class="empty">Nothing here.</div>`}</div>
  ${viewStays(t)}
  ${(t.checklist||[]).length?checklistBlock(t):""}`;
}
/* Booking links: the official page when the trip file has one, otherwise a search to find where to book.
   A booking can also list other options (other restaurants for a dinner, say). */
/* Optional extras: things you might add. They come from the trip file's "extras" list and from any
   booking marked optional. "Add to a day" puts it in that day's plan; optional bookings then become
   "To book". */
function extraItems(t){
  const inPlan=id=>(t.days||[]).some(d=>d.steps.some(s=>s.extra===id||s.booking===id));
  const ex=(t.extras||[]).map(x=>({kind:"extra",id:x.id,title:x.title,when:x.when||"",date:x.date||"",time:x.time||"",notes:x.notes||"",url:x.url||"",options:x.options||[],place:x.place||"",added:inPlan(x.id)}));
  const bk=(t.bookings||[]).filter(b=>statusOf("booking",b)==="optional"||(b.optional&&inPlan(b.id))).map(b=>({kind:"booking",id:b.id,title:b.title,when:b.when||(b.date?fmtDay(b.date,true):""),date:b.date||"",time:b.time||"",notes:b.notes||"",url:bookHref(t,b),official:!!b.url,options:b.options||[],place:b.place||"",added:inPlan(b.id),b}));
  return [...ex,...bk];
}
function extrasBlock(t){
  const items=extraItems(t); if(!items.length) return "";
  const dayOpts=sel=>(t.days||[]).map(d=>`<option value="${esc(d.date)}" ${d.date===sel?"selected":""}>${esc(fmtDay(d.date,true))}</option>`).join("");
  return `<div class="section-head"><h2>Optional extras</h2><span class="small muted">Not in the plan unless you add them</span></div>
  <div class="grid cols-2">${items.map(x=>`<div class="card extra ${x.added?"on":""}">
    <div class="spread"><h3>${esc(x.title)}</h3>${x.added?`<span class="pill s-booked">In the plan</span>`:`<span class="pill s-optional">Optional</span>`}</div>
    ${x.when?`<div class="when">${esc(x.when)}</div>`:""}${x.notes?`<p class="small" style="margin:6px 0">${esc(x.notes)}</p>`:""}${bookOptions(x)}
    <div class="row" style="margin-top:8px">${x.url?`<a class="btn sm" href="${esc(x.url)}" target="_blank" rel="noopener">${x.kind==="booking"?(x.official?"Book":"Find where to book"):"Website"} ${ICON.ext}</a>`:""}
      ${(t.days||[]).length?(x.added?`<button class="btn sm" data-extra-remove="${esc(x.id)}">Take out of the plan</button>`
        :`<label class="sr" for="ex-${esc(x.id)}">Day for ${esc(x.title)}</label><select id="ex-${esc(x.id)}" class="field sm">${dayOpts(x.date)}</select><button class="btn sm primary" data-extra-add="${esc(x.id)}">Add to day</button>`):""}</div>
  </div>`).join("")}</div>`;
}
function extraClick(el){
  const t=trip(); if(!t) return false;
  if(el.dataset.extraAdd){ const x=extraItems(t).find(y=>y.id===el.dataset.extraAdd); const sel=$("#ex-"+CSS.escape(el.dataset.extraAdd)); const d=x&&(t.days||[]).find(y=>y.date===(sel?sel.value:x.date)); if(!x||!d) return true;
    const step={time:x.time||"",title:x.title}; if(x.place&&t.places[x.place]) step.place=x.place; if(x.kind==="booking"){ step.booking=x.id; x.b.optional=true; } else step.extra=x.id;
    // the same stop at the same time (e.g. "Höfn, dinner") becomes this extra rather than a second line
    const same=d.steps.findIndex(s=>x.time&&s.time===x.time&&step.place&&s.place===step.place&&!s.booking&&!s.extra);
    if(same>=0){ step.was=d.steps[same].title; step.next=d.steps[same].next; d.steps[same]=step; }
    else { const i=x.time? d.steps.findIndex(s=>s.time&&s.time>x.time) : -1; if(i>=0) d.steps.splice(i,0,step); else d.steps.push(step); }
    persistTrip(t); if(x.kind==="booking") setStatus("booking",x.b,"todo"); render(); toast(`Added ${x.title} to ${fmtDay(d.date,true)}`); return true; }
  if(el.dataset.extraRemove){ const id=el.dataset.extraRemove; (t.days||[]).forEach(d=>{ d.steps=d.steps.map(s=>(s.extra===id||s.booking===id)&&s.was? {time:s.time,title:s.was,place:s.place,next:s.next} : s).filter(s=>s.extra!==id&&s.booking!==id); });
    const b=(t.bookings||[]).find(y=>y.id===id); persistTrip(t); if(b&&b.optional) setStatus("booking",b,"optional"); render(); toast("Taken out of the plan"); return true; }
  return false;
}
function bookHref(t,b){ return b.url || "https://www.google.com/search?q="+encodeURIComponent([b.title,b.provider&&b.provider!==b.title?b.provider:"",t.region||"","book"].filter(Boolean).join(" ")); }
function bookLink(t,b,cls){ const st=b.status; const label=b.url?(st==="booked"||st==="paid"?"Booking site":"Book"):"Find where to book";
  return `<a class="${cls||"btn sm"}" href="${esc(bookHref(t,b))}" target="_blank" rel="noopener">${label} ${ICON.ext}</a>`; }
function bookOptions(b){ const o=(b.options||[]).filter(x=>x&&x.title); if(!o.length) return "";
  return `<details class="bkopts"><summary class="small">${o.length} other option${o.length===1?"":"s"}</summary><ul>${o.map(x=>`<li>${x.url?`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>`:`<strong>${esc(x.title)}</strong>`}${x.note?` <span class="small muted">${esc(x.note)}</span>`:""}</li>`).join("")}</ul></details>`; }
function bookingCard(t,kind,b,today){
  const st=statusOf(kind,b); const when=b.date? [fmtDay(b.date,true),b.time].filter(Boolean).join(", ") : (b.at? fmtWhen(b.at):"");
  const late=st==="todo"&&b.bookBy&&b.bookBy<=today;
  return `<div class="card bk stripe ${st}">
    <div class="spread"><div style="min-width:0"><h3>${esc(b.title)}</h3>${b.provider?`<div class="small muted">${esc(b.provider)}</div>`:""}</div><span class="pill s-${st}">${STATUS[st]}</span></div>
    ${when?`<div class="when">${esc(when)}${b.people?` · ${b.people} people`:""}</div>`:""}
    <dl class="kv">${b.where?`<dt>Where</dt><dd>${esc(b.where)}</dd>`:""}${b.ref?`<dt>Ref</dt><dd class="mono">${esc(b.ref)}</dd>`:""}${b.cost!=null&&b.cost!==""?`<dt>Cost</dt><dd>${money(b.cost,t.currency)}</dd>`:""}${b.bookBy&&st==="todo"?`<dt>Book by</dt><dd style="${late?"color:var(--bad);font-weight:700":""}">${esc(fmtDay(b.bookBy,true))}${late?" (overdue)":""}</dd>`:""}${b.until?`<dt>Return</dt><dd>${esc(fmtWhen(b.until))}</dd>`:""}${b.notes?`<dt>Notes</dt><dd>${esc(b.notes)}</dd>`:""}</dl>
    ${bookOptions(b)}
    <div class="spread" style="align-items:center">${statusControl(kind,b,st)}${kind==="booking"||b.url||st==="todo"?bookLink(t,Object.assign({},b,{status:st})):""}</div></div>`;
}
function statusControl(kind,b,st){
  const opts = kind==="check"? [] : ["todo","booked","paid","optional"];
  return `<div class="seg" role="group" aria-label="Status of ${esc(b.title)}">${opts.map(o=>`<button data-status="${o}" data-kind="${kind}" data-id="${esc(b.id)}" aria-pressed="${st===o}">${STATUS[o]}</button>`).join("")}</div>${statusMetaLine(kind,b)}`;
}
function checklistBlock(t){
  const groups={}; t.checklist.forEach(c=>{(groups[c.group||"Other"]=groups[c.group||"Other"]||[]).push(c)});
  return `<div class="section-head"><h2>Packing and prep</h2><span class="small muted">Share the trip file to pass ticks on</span></div>
  <div class="grid cols-3">${Object.entries(groups).map(([g,list])=>`<div class="card"><h3>${esc(g)}</h3><ul class="checklist">${list.map(c=>{const d=statusOf("check",c)==="done"; return `<li class="${d?"done":""}"><label><input type="checkbox" id="chk-${esc(c.id)}" data-check="${esc(c.id)}" ${d?"checked":""}><span>${esc(c.title)}</span></label></li>`}).join("")}</ul></div>`).join("")}</div>`;
}
function readOnlyNote(t){ return S.trips[t.id]&&S.canWrite===false? `<span class="small muted">View only: ask the trip owner for Contributor access to change bookings.</span>` : (!S.trips[t.id]? `<span class="small muted">Saved on this device. Share the trip file to pass your ticks on.</span>`:""); }

function viewStays(t){
  const stays=t.stays||[], trans=t.transport||[];
  const total=stays.reduce((a,s)=>a+(typeof s.cost==="number"?s.cost:0),0), people=(t.travellers||[]).length||1;
  return `<div class="section-head"><h2>Stays</h2>${total?`<span class="mono small muted">${money(total,t.currency)} total · ${money(total/people,t.currency)} each</span>`:""}</div>
  <div class="grid cols-2">${stays.map(s=>{const st=statusOf("stay",s), p=t.places[s.place]; const nn=nights(s.checkIn,s.checkOut);
    return `<div class="card stripe ${st}"><div class="spread"><div><h3>${esc(s.name)}</h3><div class="small muted">${esc(s.via||"")}${s.host?" · Host "+esc(s.host):""}</div></div><span class="pill s-${st}">${STATUS[st]}</span></div>
    <dl class="kv"><dt>Check in</dt><dd class="mono">${esc(fmtWhen(s.checkIn))}</dd><dt>Check out</dt><dd class="mono">${esc(fmtWhen(s.checkOut))}</dd>${nn!=null?`<dt>Nights</dt><dd class="mono">${nn}</dd>`:""}
    <dt>Address</dt><dd>${esc(s.address||"")} ${s.address?`<button class="btn" style="padding:2px 8px;margin-left:4px" data-copy="${esc(s.address)}" aria-label="Copy address">${ICON.copy}</button>`:""}</dd>
    ${typeof s.cost==="number"?`<dt>Cost</dt><dd class="mono">${money(s.cost,t.currency)}${nn?` (${money(s.cost/nn,t.currency)} a night)`:""}</dd>`:""}${s.ref?`<dt>Ref</dt><dd class="mono">${esc(s.ref)}</dd>`:""}${s.cancellation?`<dt>Cancel</dt><dd>${esc(s.cancellation)}</dd>`:""}${s.notes?`<dt>Notes</dt><dd>${esc(s.notes)}</dd>`:""}</dl>
    <div class="spread" style="margin-top:10px;align-items:center">${statusControl("stay",s,st)}${p?`<a class="small" href="${gmapsPlace(p)}" target="_blank" rel="noopener">Directions</a>`:s.address?`<a class="small" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}" target="_blank" rel="noopener">Directions</a>`:""}</div></div>`}).join("")}</div>
  <div class="section-head"><h2>Getting around</h2></div>
  <div class="grid cols-2">${trans.map(x=>{const st=statusOf("transport",x); const pu=t.places[x.pickup], dr=t.places[x.dropoff];
    return `<div class="card stripe ${st}"><div class="spread"><div><div class="eyebrow">${esc(x.kind==="car"?"Car hire":x.kind==="flight"?"Flight":x.kind||"Travel")}</div><h3>${esc(x.title)}</h3>${x.provider?`<div class="small muted">${esc(x.provider)}</div>`:""}</div><span class="pill s-${st}">${STATUS[st]}</span></div>
    <dl class="kv">${x.at?`<dt>${x.kind==="car"?"Pick up":"When"}</dt><dd class="mono">${esc(fmtWhen(x.at))}${pu?" · "+esc(pu.name):""}</dd>`:""}${x.until?`<dt>Return</dt><dd class="mono">${esc(fmtWhen(x.until))}${dr?" · "+esc(dr.name):""}</dd>`:""}${x.ref?`<dt>Ref</dt><dd class="mono">${esc(x.ref)}</dd>`:""}${x.notes?`<dt>Notes</dt><dd>${esc(x.notes)}</dd>`:""}</dl>
    <div style="margin-top:10px">${statusControl("transport",x,st)}</div></div>`}).join("")}</div>`;
}

function regions(t){
  const out=[]; const add=(key,label)=>{const p=t.places[key]; if(p&&!out.some(o=>o.key===key)) out.push({key,label,p});};
  (t.stays||[]).forEach(s=>s.place&&add(s.place,s.name));
  (t.days||[]).forEach(d=>{ const ks=d.steps.map(s=>s.place).filter(k=>t.places[k]&&!t.places[k].waypoint&&!isStay(t,k)); if(ks.length){ const far=ks[Math.floor(ks.length/2)]; add(far, d.title+" area"); } });
  return out;
}
function viewOffline(t){
  const rs=regions(t), r=mapsRecord(t), d=S.mapDl&&S.mapDl.running&&S.mapDl.trip===t.id;
  return `<div class="grid cols-2">
   <div class="card"><h2 style="margin-bottom:6px">Maps without signal</h2>
    <p style="margin-top:0">Save this trip's maps in Tripster before you fly, on Wi-Fi. The day maps, the roads you'll drive, every stop and the blue dot showing where you are then work anywhere, with no signal.</p>
    <p class="small muted" style="margin-top:0">Tripster saves the whole trip area, plus close-up detail along each day's roads and around every place: usually a few tens of MB. If you change the plan, save again and only the new areas download.</p>
    <div class="offline-maps">${d? `<div class="mapdl" data-mapdl></div>` : r? `<p style="margin:0 0 10px">${mapsStatus(t,false)}</p><div class="row"><button class="btn" data-maps-save>${r.sig!==mapSig(t)?"Update offline maps":"Check for missing pieces"}</button></div>` : `<div class="row"><button class="btn primary" data-maps-save>${ICON.offline} Save maps for offline</button></div>`}</div>
    <p class="small muted">To check, turn on flight mode and open the Days tab. On a phone, add Tripster to your home screen so the saved maps aren't cleared.</p>
    <details style="margin-top:12px"><summary><strong>Spoken turn-by-turn directions with no signal</strong></summary>
    <p class="small">Tripster shows where you are on the map but doesn't speak directions. For that, also save these areas in Google Maps:</p>
    <ol class="steps"><li>Open each link below in the Google Maps app.</li><li>Tap your profile picture, then <strong>Offline maps</strong>, then <strong>Select your own map</strong>.</li><li>Fit the blue box around the area and tap <strong>Download</strong>. One box can cover a large region.</li></ol>
    <ul class="next-list" style="margin-top:12px">${rs.map(r=>`<li><span>${esc(r.label)}<br><span class="small muted">${esc(r.p.name)}</span></span><a class="btn" href="${gmapsPlace(r.p)}" target="_blank" rel="noopener">${ICON.map} Open area</a></li>`).join("")}</ul></details>
   </div>
   <div class="card"><h2 style="margin-bottom:6px">This app without signal</h2>
    <p style="margin-top:0">${S.swReady?"This app is saved on this device. Trips, timelines and bookings all open with no connection, and so do day maps once you've saved them.":"Open the app once with a connection and it saves itself for offline use. Then trips, maps and bookings open with no signal."}</p>
    ${installCard()}
    <h3 style="margin:16px 0 6px">Full copies</h3>
    <p style="margin-top:0" class="small">For yourself or someone you fully trust: these include bookings, addresses and references. To show friends where you went, use Share trip story on the Overview instead.</p>
    <div class="row"><button class="btn" data-save="json">Export full trip file</button><button class="btn" data-save="html">Full one-page copy</button></div>
   </div></div>`;
}

const TEMPLATE = {format:"trip-planner/1",id:"porto-lisbon-2027",title:"Porto and Lisbon",tagline:"Five days of food, tiles and viewpoints.",region:"Portugal",start:"2027-05-01",end:"2027-05-05",travellers:["Sam","Alex"],currency:"GBP",
  daylight:{sunrise:"06:35",sunset:"20:40"},
  places:{OPO:{name:"Porto airport",lat:41.2481,lon:-8.6814},HOTEL:{name:"Hotel in Ribeira",lat:41.1407,lon:-8.6130},LIVRARIA:{name:"Livraria Lello",lat:41.1469,lon:-8.6149},COIMBRA:{name:"Coimbra",lat:40.2033,lon:-8.4103,waypoint:true}},
  stays:[{id:"porto-hotel",name:"Hotel in Ribeira",address:"Street, Porto",place:"HOTEL",checkIn:"2027-05-01T15:00",checkOut:"2027-05-03T11:00",host:"",via:"Booking.com",ref:"",cost:420,cancellation:"Free until 28 Apr",status:"booked",notes:""}],
  transport:[{id:"flight-out",kind:"flight",title:"London to Porto",at:"2027-05-01T09:00",ref:"",status:"booked"},{id:"car",kind:"car",title:"Hire car",provider:"",at:"2027-05-03T10:00",until:"2027-05-05T10:00",pickup:"HOTEL",dropoff:"OPO",status:"todo"}],
  bookings:[{id:"lello",title:"Livraria Lello tickets",provider:"Livraria Lello",date:"2027-05-02",time:"10:00",people:2,url:"https://www.livrarialello.pt",bookBy:"2027-04-20",cost:"€10 each",status:"todo",notes:""}],
  days:[{date:"2027-05-02",title:"Old Porto",color:"#0B5F73",stay:"porto-hotel",route:["HOTEL","LIVRARIA"],steps:[{time:"09:30",title:"Hotel",place:"HOTEL",next:"Walk 15 min"},{time:"10:00",title:"Livraria Lello",place:"LIVRARIA",booking:"lello",note:"Arrive 10 minutes early"}]}],
  getaround:[{city:"Porto",fromAirport:[{mode:"metro",how:"Metro line E (violet) to Trindade, then walk or change",mins:35,cost:"€2.60"},{mode:"taxi",how:"Taxi or Bolt/Uber from the arrivals level",mins:25,cost:"€25–30"}],
    pass:{name:"Andante card",where:"Metro machines",tip:"Buy a reusable card and load single trips or a 24 h Tour pass"},apps:["Bolt","Uber","Metro do Porto"],
    tips:["The centre is steep: wear grippy shoes","Funicular dos Guindais saves the climb from Ribeira"],avoid:["Unofficial taxi touts in Ribeira"]}],
  dishes:[{name:"Francesinha",what:"Layered meat sandwich under melted cheese and a beer-tomato sauce",veg:false,city:"Porto",
    where:[{name:"Café Santiago",lat:41.1466,lon:-8.6067,why:"The classic; expect a queue at lunch",price:"€€"}]},
    {name:"Pastel de nata",what:"Custard tart with flaky pastry, best warm with cinnamon",veg:true,city:"Porto",
    where:[{name:"Manteigaria",lat:41.1489,lon:-8.6067,why:"Baked all day, still warm",price:"€"}]}],
  checklist:[{id:"passport",title:"Passports",group:"Documents"}],notes:[{title:"Emergency",body:"Call 112."}],links:[{title:"Weather",url:"https://www.ipma.pt/en/"}]};

/* ---------- loading & validation ---------- */
function validate(obj){
  if(!obj||typeof obj!=="object") return "That isn't a trip file.";
  if(obj.format!=="trip-planner/1"&&obj.format!=="tripster/1") return "This file is missing format: \"trip-planner/1\".";
  if(!obj.id||!/^[A-Za-z0-9_.~:@+-]{1,120}$/.test(obj.id)) return "The trip id must be letters, digits and dashes only.";
  if(!obj.title) return "The trip needs a title.";
  if(!Array.isArray(obj.days)) return "The trip needs a days list (it can be empty).";
  obj.places=obj.places||{}; obj.stays=obj.stays||[]; obj.bookings=obj.bookings||[]; obj.transport=obj.transport||[];
  for(const d of obj.days){ if(!d.date||!Array.isArray(d.steps)) return "Each day needs a date and a steps list."; }
  // optional local know-how: keep what's usable, quietly drop the rest
  obj.getaround=normGetaround(obj.getaround); if(!obj.getaround.length) delete obj.getaround;
  obj.dishes=normDishes(obj.dishes); if(!obj.dishes.length) delete obj.dishes;
  return null;
}
async function loadTripText(text){
  const msg=$("#load-msg"); let obj;
  try{ obj=JSON.parse(text); }catch(e){ msg.textContent="That file isn't valid JSON. Check for a missing comma or bracket."; return; }
  const err=validate(obj); if(err){ msg.textContent=err; return; }
  const prev=allTrips()[obj.id]; if(prev&&prev.people&&!obj.people) obj.people=prev.people;
  if(isShared(obj)){ keepLocal(obj); cloudSaveTrip(obj,"uploaded a new version of the plan"); } else { keepLocal(obj); setSource(obj.id,"upload"); seedTicks(obj, true); }
  S.wx[obj.id]=loadJSON("ts.wx."+obj.id); openTrip(obj.id,"overview"); toast("Loaded "+obj.title); ensureWx(obj,true); writeSwState();
}
function seedTicks(obj, fromFile){
  // A shared trip file carries the sender's ticks in item.status and packed[]; adopt them.
  const cur=Object.assign({}, S.status[obj.id]);
  if(fromFile && Array.isArray(obj.packed)) obj.packed.forEach(id=>{ cur["check:"+id]="done"; });
  if(fromFile){ ["booking:bookings","stay:stays","transport:transport"].forEach(p=>{ const [k,f]=p.split(":"); (obj[f]||[]).forEach(x=>{ delete cur[k+":"+x.id]; }); }); }
  S.status[obj.id]=cur; store.set("tp.status."+obj.id, JSON.stringify(cur));
}
function keepLocal(obj){ S.localTrips[obj.id]=obj; try{ const all=JSON.parse(store.get("tp.local")||"{}"); all[obj.id]=obj; store.set("tp.local",JSON.stringify(all)); }catch(e){} }

/* ---------- offline copy ---------- */
function offlineHTML(t){
  const P=(k)=>t.places[k]; const st=(k,i)=>STATUS[statusOf(k,i)];
  const row=(a,b)=>b?`<tr><th>${esc(a)}</th><td>${b}</td></tr>`:"";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(t.title)} (offline)</title>
<style>body{font:16px/1.5 -apple-system,Segoe UI,system-ui,sans-serif;margin:0 auto;max-width:760px;padding:16px;color:#14222B;background:#fff}h1{font-size:1.6rem;margin:.2em 0}h2{margin-top:1.6em;border-bottom:2px solid #14222B;padding-bottom:4px}h3{margin:1.2em 0 .3em}table{border-collapse:collapse;width:100%;font-size:.95rem}th{text-align:left;color:#5A6B75;font-weight:600;padding:3px 10px 3px 0;vertical-align:top;width:7.5em}td{padding:3px 0}.s{display:inline-block;padding:0 8px;border-radius:9px;background:#eef2f3;font-size:.8rem;font-weight:700}.t{font-family:ui-monospace,Menlo,monospace;color:#5A6B75}ol{padding-left:0;list-style:none}li{padding:6px 0;border-bottom:1px solid #e3eaec}a{color:#0B5F73}.card{border:1px solid #d3dde1;border-radius:10px;padding:10px 12px;margin:8px 0}@media(prefers-color-scheme:dark){body{background:#0E171C;color:#E6EEF1}.s{background:#1D2D35}li{border-color:#2A3C45}.card{border-color:#2A3C45}a{color:#5CC2D6}h2{border-color:#E6EEF1}}</style></head><body>
<h1>${esc(t.title)}</h1><p>${esc(fmtDay(t.start,true))} – ${esc(fmtDay(t.end,true))} · ${esc((t.travellers||[]).join(", "))}</p><p style="color:#5A6B75">Saved ${esc(new Date().toLocaleString("en-GB"))}. Map links need a connection or Google Maps offline areas.</p>
<h2>Day by day</h2>${(t.days||[]).map(d=>`<h3>${esc(fmtDay(d.date,true))}: ${esc(d.title)}</h3><ol>${d.steps.map(s=>{const p=P(s.place);return `<li><span class="t">${esc(s.time||"")}</span> <strong>${esc(s.title)}</strong>${s.next?`<br><small>Then: ${esc(s.next)}</small>`:""}${p&&!p.waypoint?` <a href="${gmapsPlace(p)}">map</a>`:""}</li>`}).join("")}</ol>${gmapsDay(t,d)?`<a href="${gmapsDay(t,d)}">Whole day in Google Maps</a>`:""}`).join("")}
<h2>Bookings</h2>${(t.bookings||[]).map(b=>`<div class="card"><strong>${esc(b.title)}</strong> <span class="s">${esc(st("booking",b))}</span><table>${row("When",esc([fmtDay(b.date,true),b.time].filter(Boolean).join(", ")))}${row("Where",esc(b.where||""))}${row("Ref",esc(b.ref||""))}${row("Notes",esc(b.notes||""))}</table></div>`).join("")}
<h2>Stays</h2>${(t.stays||[]).map(s=>`<div class="card"><strong>${esc(s.name)}</strong> <span class="s">${esc(st("stay",s))}</span><table>${row("Address",esc(s.address||""))}${row("Check in",esc(fmtWhen(s.checkIn)))}${row("Check out",esc(fmtWhen(s.checkOut)))}${row("Ref",esc(s.ref||""))}${row("Cancel",esc(s.cancellation||""))}${row("Host",esc(s.host||""))}</table></div>`).join("")}
<h2>Travel</h2>${(t.transport||[]).map(x=>`<div class="card"><strong>${esc(x.title)}</strong> <span class="s">${esc(st("transport",x))}</span><table>${row("When",esc(fmtWhen(x.at||"")))}${row("Return",esc(x.until?fmtWhen(x.until):""))}${row("Ref",esc(x.ref||""))}${row("Notes",esc(x.notes||""))}</table></div>`).join("")}
${(t.notes||[]).length?`<h2>Good to know</h2>${t.notes.map(n=>`<p><strong>${esc(n.title)}.</strong> ${esc(n.body)}</p>`).join("")}`:""}
</body></html>`;
}
function withTicks(t){
  const c=JSON.parse(JSON.stringify(t));
  ["booking:bookings","stay:stays","transport:transport"].forEach(p=>{ const [k,f]=p.split(":"); (c[f]||[]).forEach(x=>{ x.status=statusOf(k,x); }); });
  const done=(c.checklist||[]).filter(x=>statusOf("check",x)==="done").map(x=>x.id); if(done.length) c.packed=done;
  return c;
}
async function save(kind){
  const t=trip();
  const files={
    html:[(t?t.id:"trip")+"-offline.html",()=>offlineHTML(t),"text/html"],
    json:[(t?t.id:"trip")+".trip.json",()=>JSON.stringify(withTicks(t),null,2),"application/json"],
    template:["trip-template.trip.json",()=>JSON.stringify(TEMPLATE,null,2),"application/json"],
    backup:["tripster-backup-"+todayISO()+".json",()=>JSON.stringify({format:"trip-planner-backup/1",savedAt:new Date().toISOString(),trips:S.localTrips,status:S.status},null,2),"application/json"]};
  const [filename,make,type]=files[kind];
  const blob=new Blob([make()],{type});
  const touch=matchMedia("(pointer:coarse)").matches;
  if(touch && navigator.canShare){
    try{ const f=new File([blob],filename,{type}); if(navigator.canShare({files:[f]})){ await navigator.share({files:[f],title:filename}); return; } }
    catch(e){ if(e&&e.name==="AbortError") return; }
  }
  const url=URL.createObjectURL(blob), a=document.createElement("a");
  a.href=url; a.download=filename; a.rel="noopener"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000); toast("Saved "+filename);
}

function installCard(){
  if(S.standalone) return `<h3>Installed</h3><p class="small" style="margin:0">You're using Tripster from your home screen. It works offline.</p>`;
  const ua=navigator.userAgent, ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1), android=/Android/.test(ua), ff=/Firefox|FxiOS/.test(ua), mac=/Macintosh/.test(ua)&&!ios, safari=/Safari/.test(ua)&&!/Chrome|Chromium|CriOS|Edg|FxiOS|Firefox/.test(ua);
  const ways=[
    ["ios","iPhone and iPad","In Safari tap Share, then <em>Add to Home Screen</em>. On iOS 16.4 or later, Chrome, Edge, Firefox and Brave also have <em>Add to Home Screen</em> under Share."],
    ["android","Android (Chrome, Edge, Brave, Samsung Internet)","Tap the menu, then <em>Install app</em> or <em>Add to Home screen</em>."],
    ["androidff","Android Firefox","Tap the menu, then <em>Install</em> or <em>Add to Home screen</em>."],
    ["desk","Computer (Chrome, Edge, Brave)","Click the install icon at the right of the address bar."],
    ["macsafari","Mac Safari","File, then <em>Add to Dock</em>."],
    ["deskff","Computer Firefox","Can't install apps, but Tripster still works offline in a normal tab once opened. Bookmark it."]];
  const mine = ios?"ios" : android? (ff?"androidff":"android") : mac&&safari? "macsafari" : ff? "deskff" : "desk";
  const main=ways.find(w=>w[0]===mine), rest=ways.filter(w=>w[0]!==mine);
  const btn=S.installEvt?`<div class="row" style="margin:6px 0 10px"><button class="btn primary" data-install>Install Tripster</button></div>`:"";
  return `<h3 style="margin-bottom:6px">Install on this device</h3>${btn}
   <div class="install-steps"><div><strong>${main[1]}</strong>${main[2]}</div></div>
   <details style="margin-top:10px"><summary class="small" style="cursor:pointer;font-weight:700">Other phones and browsers</summary><div class="install-steps">${rest.map(w=>`<div><strong>${w[1]}</strong>${w[2]}</div>`).join("")}</div></details>`;
}
function restoreBackup(text){
  let b; try{ b=JSON.parse(text); }catch(e){ toast("That backup isn't valid."); return; }
  if(!b||b.format!=="trip-planner-backup/1"){ if(b&&b.format==="trip-planner/1") return loadTripText(text); toast("That isn't a Tripster backup."); return; }
  Object.entries(b.trips||{}).forEach(([id,t])=>{ if(!validate(t)){ keepLocal(t); setSource(id,"upload"); } });
  Object.entries(b.status||{}).forEach(([id,s])=>{ S.status[id]=s; store.set("tp.status."+id,JSON.stringify(s)); });
  pickDefault(); render(); toast("Backup restored");
}
function setSource(id,src){ try{ const m=JSON.parse(store.get("tp.src")||"{}"); m[id]=src; store.set("tp.src",JSON.stringify(m)); }catch(e){} }
function sourceOf(id){ try{ return JSON.parse(store.get("tp.src")||"{}")[id]; }catch(e){ return null; } }

/* ---------- small helpers ---------- */
function loadJSON(k){ try{ const v=store.get(k); return v? JSON.parse(v) : null; }catch(e){ return null; } }
function saveJSON(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true; }catch(e){ return false; } }
function addDays(iso,n){ const d=dateObj(iso); if(!d) return iso; d.setDate(d.getDate()+n); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function daysUntil(iso){ const a=dateObj(iso), b=dateObj(todayISO()); return a&&b? Math.round((a-b)/864e5) : null; }
function slug(s){ return String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[ðÐ]/g,"d").replace(/[þÞ]/g,"th").replace(/[æÆ]/g,"ae").replace(/[øØ]/g,"o").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"trip"; }
function ago(iso){ if(!iso) return ""; const m=Math.round((Date.now()-new Date(iso))/6e4); if(m<1) return "just now"; if(m<60) return m+" min ago"; const h=Math.round(m/60); if(h<36) return h+" h ago"; return Math.round(h/24)+" days ago"; }
function openTrip(id, tab){
  if(S.screen==="live") liveLeave();
  const card=document.querySelector(`[data-open="${CSS.escape(id)}"] h3`);
  navMotion("up", ()=>{ S.tripId=id; store.set("tp.trip",id); S.screen="trip"; S.day=null; S.wxPlace=null; S.wxDate=null; S.placeResults=null; S.confirm=null; S.tab=tab||"overview"; store.set("tp.tab",S.tab); render(); window.scrollTo({top:0}); },
    card? {from:card, to:()=>$("#top h1")} : null);
  const t=trip(); if(t) ensureWx(t); }
function persistTrip(t,note){ keepLocal(t); if(isShared(t)) cloudSaveTrip(t,note); else setSource(t.id,"upload"); writeSwState(); }

/* ---------- weather: data ---------- */
const WXI = {
  sun:'<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  part:'<path d="M8 3v1.5M3.5 8H5M4.8 4.8l1 1M11.2 4.8l-1 1"/><circle cx="8" cy="8" r="2.6"/><path d="M9 20h8.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.4 1.2A2.9 2.9 0 0 0 9 20z"/>',
  cloud:'<path d="M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.3 1.5A3.3 3.3 0 0 0 7 18z"/>',
  fog:'<path d="M4 8h16M3 12h18M5 16h14M8 20h8"/>',
  rain:'<path d="M7 14h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.3 1.5A3.3 3.3 0 0 0 7 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
  snow:'<path d="M7 14h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.3 1.5A3.3 3.3 0 0 0 7 14z"/><g fill="currentColor" stroke="none"><circle cx="8" cy="17.5" r="1.1"/><circle cx="12" cy="19" r="1.1"/><circle cx="16" cy="17.5" r="1.1"/><circle cx="10" cy="21.5" r="1.1"/><circle cx="14" cy="21.5" r="1.1"/></g>',
  storm:'<path d="M7 14h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.3 1.5A3.3 3.3 0 0 0 7 14z"/><path d="M12.5 15l-2.5 4h3l-2 4"/>'
};
function wxIcon(code){ const k=TSWX.kind(code); return `<span class="wxi wx-${k}" title="${esc(TSWX.WMO[code]||"")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${WXI[k]}</svg></span>`; }
const COMPASS=["N","NE","E","SE","S","SW","W","NW"];
function windTxt(ws,wg,wd){ const from=wd==null?"":COMPASS[Math.round(wd/45)%8];
  return `<svg class="warr" viewBox="0 0 12 12" style="transform:rotate(${(wd||0)+180}deg)" aria-hidden="true"><path d="M6 11V1M6 1L2.5 4.5M6 1l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg> ${Math.round(ws)}<span class="muted">/${Math.round(wg)}</span> m/s${from?` <span class="muted">${from}</span>`:""}`; }
function precipTxt(p,sn){ return sn>0? `${sn} cm snow` : p>0? `${p} mm` : `<span class="muted">dry</span>`; }

function wxPoints(t){
  const keys=[]; const add=k=>{ if(k&&t.places[k]&&!t.places[k].waypoint&&!keys.includes(k)) keys.push(k); };
  TSWX.itinerary(t).forEach(x=>add(x.key)); (t.stays||[]).forEach(s=>add(s.place)); Object.keys(t.places||{}).forEach(add);
  return keys.slice(0,80).map(k=>({key:k,lat:t.places[k].lat,lon:t.places[k].lon})).filter(p=>isFinite(p.lat)&&isFinite(p.lon));
}
function recompute(t){
  const W=S.wx[t.id]; if(!W) return;
  S.alerts[t.id]=TSWX.alerts(t,W);
  S.changes[t.id]=loadJSON("ts.chg."+t.id)||null;
}
async function ensureWx(t, force){
  if(!t||!navigator.onLine||S.wxBusy[t.id]) return;
  const W=S.wx[t.id]; if(!force && W && Date.now()-new Date(W.fetchedAt) < 2*60*60e3) return;
  if(!force && S.wxErr[t.id] && Date.now()-(S.wxErrAt||0) < 20*60e3) return;
  if(!force && (t.end||"9999") < todayISO()) return;
  const pts=wxPoints(t); if(!pts.length) return;
  S.wxBusy[t.id]=true; S.wxErr[t.id]=null; if(S.tab==="weather"&&S.screen==="trip") render();
  try{
    const res=await TSWX.fetchWx(pts); if(!Object.keys(res.places).length) throw new Error("empty");
    const prev=loadJSON("ts.snap."+t.id), snap=TSWX.snapshot(t,res), chg=TSWX.changes(t,prev,snap);
    S.wx[t.id]=res; saveJSON("ts.wx."+t.id,res); saveJSON("ts.snap."+t.id,snap);
    if(chg.length){ const c={at:res.fetchedAt, since:prev&&W?W.fetchedAt:null, items:chg}; saveJSON("ts.chg."+t.id,c); }
    recompute(t); notifyNew(t, S.alerts[t.id], chg);
  }catch(e){ S.wxErr[t.id]= !navigator.onLine? "You're offline. Showing the last saved forecast." : e&&e.limit? "The free weather service is busy right now. Showing the last saved forecast; it will retry later." : "Couldn't reach the weather service. Showing the last saved forecast."; }
  if(S.wxErr[t.id]) S.wxErrAt=Date.now();
  S.wxBusy[t.id]=false;
  if(S.screen==="home" || S.tripId===t.id) render();
}
let refreshing=false;
async function refreshAll(){ if(refreshing) return; refreshing=true;
  try{ const all=allTrips(); for(const id of Object.keys(all)){ const t=all[id]; if((t.end||"")>=todayISO() && daysUntil(t.start)<=120){ await ensureWx(t); await loadLive(t); } } }
  finally{ refreshing=false; } }

/* ---------- alerts and notifications ---------- */
async function swReg(){ try{ return "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null; }catch(e){ return null; } }
async function notifyNew(t, alerts, chg){
  if(!S.alertsOn || !("Notification" in window) || Notification.permission!=="granted") return;
  const sent=new Set(loadJSON("ts.notified")||[]); const items=[];
  (alerts||[]).forEach(a=>{ const id=t.id+"|"+a.id+"|"+a.level; if(!sent.has(id)){ sent.add(id); items.push(`${fmtDay(a.date,true)}: ${a.title} ${a.detail} (${a.places.slice(0,3).join(", ")})`); } });
  (chg||[]).forEach(c=>{ const id=t.id+"|"+c.id; if(!sent.has(id)){ sent.add(id); items.push(`${fmtDay(c.date,true)} ${c.name}: ${c.text}`); } });
  if(!items.length) return;
  saveJSON("ts.notified",[...sent].slice(-400));
  const title="Tripster: weather for "+t.title, body=items.slice(0,4).join("\n")+(items.length>4?`\n+${items.length-4} more`:"");
  const reg=await swReg();
  try{ if(reg&&reg.showNotification) await reg.showNotification(title,{body,tag:"wx-"+t.id,icon:"icons/icon-192.png",badge:"icons/icon-192.png",data:{trip:t.id}}); else new Notification(title,{body,icon:"icons/icon-192.png"}); }catch(e){}
}
async function toggleAlerts(){
  if(S.alertsOn){ S.alertsOn=false; store.set("ts.alerts","0"); toast("Weather alerts off"); render(); return; }
  if(!("Notification" in window)){ toast("This browser can't show notifications. On iPhone, install Tripster to the home screen first."); return; }
  let p=Notification.permission; if(p==="default"){ try{ p=await Notification.requestPermission(); }catch(e){} }
  if(p!=="granted"){ toast("Notifications are blocked for this site. Allow them in the browser's site settings."); render(); return; }
  S.alertsOn=true; store.set("ts.alerts","1"); writeSwState();
  const reg=await swReg();
  try{ if(reg&&reg.periodicSync){ const st=await navigator.permissions.query({name:"periodic-background-sync"}); if(st.state==="granted") await reg.periodicSync.register("tripster-wx",{minInterval:6*60*60e3}); } }catch(e){}
  toast("Weather alerts on"); render();
}
// The service worker re-checks forecasts in the background where the browser allows it.
async function writeSwState(){
  try{ if(!("caches" in window)) return;
    const today=todayISO(), all=allTrips();
    const trips=Object.values(all).filter(t=>(t.end||"")>=today).map(t=>({id:t.id,title:t.title,start:t.start,end:t.end,places:t.places,days:t.days,stays:t.stays}));
    const c=await caches.open("tripster-state"); await c.put("state.json", new Response(JSON.stringify({alertsOn:S.alertsOn,trips}),{headers:{"content-type":"application/json"}}));
  }catch(e){}
}
function alertLi(a){ return `<li><span class="lvl ${a.level}">${a.level==="severe"?"Severe":"Warning"}</span><span><strong>${esc(fmtDay(a.date,true))}: ${esc(a.title)}</strong> ${esc(a.detail)}<br><span class="small muted">${esc(a.places.filter((v,i,x)=>x.indexOf(v)===i).slice(0,5).join(", "))}</span></span></li>`; }
function alertsCard(t, compact){
  const A=S.alerts[t.id]||[], C=S.changes[t.id], W=S.wx[t.id];
  if(!W) return "";
  const inRange=(t.days||[]).some(d=>Object.values(W.places).some(px=>px.d.time.includes(d.date)));
  if(!inRange) return compact? "" : "";
  const recent=C&&C.items&&C.items.length&&(Date.now()-new Date(C.at))<3*864e5 ? C : null;
  if(!A.length && !recent) return compact? `<div class="card alertbox ok" style="margin-bottom:14px"><strong>No extreme weather in the forecast for your trip days.</strong> <span class="small muted">Updated ${esc(ago(W.fetchedAt))}</span></div>` : "";
  return `<div class="card alertbox" style="margin-bottom:14px">
    <div class="spread"><h3>Weather alerts</h3>${compact?`<button class="btn" data-go="weather">See weather</button>`:""}</div>
    ${A.length?`<ul class="alist">${A.slice(0,compact?3:5).map(a=>alertLi(a)).join("")}</ul>${A.length>(compact?3:5)?`<details style="margin-top:8px"><summary class="small" style="cursor:pointer;font-weight:700">${A.length-(compact?3:5)} more</summary><ul class="alist">${A.slice(compact?3:5).map(a=>alertLi(a)).join("")}</ul></details>`:""}`:""}
    ${recent?`<p class="small" style="margin:10px 0 4px"><strong>Changed in the latest forecast</strong> (${esc(ago(recent.at))})</p><ul class="alist">${recent.items.slice(0,6).map(c=>`<li><span class="lvl">Change</span><span>${esc(fmtDay(c.date,true))}, ${esc(c.name)}: ${esc(c.text)}</span></li>`).join("")}</ul>`:""}
  </div>`;
}

/* ---------- weather on days ---------- */
function dayWx(t,day){
  const W=S.wx[t.id]; if(!W) return "";
  const stay=(t.stays||[]).find(s=>s.id===day.stay);
  const keys=[...day.steps.map(s=>s.place).filter(k=>t.places[k]&&!t.places[k].waypoint), stay&&stay.place].filter(Boolean);
  for(const k of keys){ const px=W.places[k]; const d=px&&TSWX.day(px,day.date); if(d) return `<div class="daywx">${wxIcon(d.c)}<span>${esc(TSWX.WMO[d.c]||"")} · <span class="mono">${Math.round(d.tmin)}° to ${Math.round(d.tmax)}°</span> · gusts ${Math.round(d.wg)} m/s${d.sn>0?` · ${d.sn} cm snow`:""}</span></div>`; }
  return "";
}
function stepWx(t,date,s){
  const W=S.wx[t.id]; const px=W&&W.places[s.place]; if(!px) return "";
  const i=TSWX.hourIndex(px,date,s.time); if(i<0) return "";
  const h=px.h; return `<div class="wxline">${wxIcon(h.c[i])}<span class="mono">${Math.round(h.t[i])}°</span><span>${windTxt(h.ws[i],h.wg[i],h.wd[i])}</span>${h.sn[i]>0?`<span>snow</span>`:h.p[i]>0.1?`<span>${h.p[i]} mm</span>`:""}</div>`;
}

/* ---------- weather tab ---------- */
const DRONES=[[8,"Level 4 wind resistance, 8 m/s (e.g. DJI Neo class)"],[10.7,"Level 5, 10.7 m/s (e.g. DJI Mini class)"],[12,"Level 6, 12 m/s (e.g. DJI Air class)"]];
function viewWeather(t){
  const W=S.wx[t.id], busy=S.wxBusy[t.id], err=S.wxErr[t.id];
  const bar=`<div class="wxbar"><span class="small muted">${W?`Forecast updated ${esc(ago(W.fetchedAt))}`:busy?"Fetching forecasts…":""}${err&&W?` · <span style="color:var(--bad)">${esc(err)}</span>`:""}</span>
    <span class="row"><button class="btn" data-wx-refresh ${busy||!navigator.onLine?"disabled":""}>${busy?"Updating…":"Refresh"}</button><button class="btn ${S.alertsOn?"primary":""}" data-alerts>${S.alertsOn?"Alerts on":"Turn on alerts"}</button></span></div>`;
  if(!W){
    if(!busy&&!err&&navigator.onLine) setTimeout(()=>ensureWx(t,true),0);
    return bar+liveSection(t)+`<div class="empty">${err? (navigator.onLine? "Couldn't get forecasts right now. Tap Refresh to try again in a few minutes." : "You're offline. Connect once to download forecasts; they're then saved for offline use.") : navigator.onLine?"Getting forecasts for every place on this trip…":"Connect to the internet once to download forecasts. They're then saved for offline use."}</div>`;
  }
  const first=Object.values(W.places)[0]; const fdates=first? first.d.time : [];
  const tripDates=(t.days||[]).map(d=>d.date).filter(d=>fdates.includes(d));
  const firstDay=((t.days||[])[0]||{}).date||t.start; const opens=addDays(firstDay,-15);
  const intro = tripDates.length? "" : `<div class="card" style="margin-bottom:14px"><strong>Trip-day forecasts start on ${esc(fmtDay(opens,true))}</strong>, 16 days before you go. Alerts begin then too. Until then, here is the forecast at your places from today, so you can check how it looks.</div>`;
  return `${bar}${liveSection(t)}${alertsCard(t,false)}${intro}
   ${tripDates.length?`<div class="section-head" style="margin-top:0"><h2>Your trip days</h2><span class="small muted">Low to high · wind/gusts · rain or snow</span></div>
   <div class="grid cols-2">${tripDates.map(date=>{ const day=t.days.find(d=>d.date===date); const pts=TSWX.itinerary(t).filter(x=>x.date===date).slice(0,7);
     return `<div class="card" style="border-top:5px solid ${esc(day.color||"var(--accent)")}"><div class="spread"><div><div class="eyebrow">${esc(fmtDay(date,true))}</div><h3 style="margin:2px 0 0">${esc(day.title)}</h3></div><button class="btn" data-wx-pick="${esc(date)}">Hourly</button></div>
       <ul class="wxrows">${pts.map(({key})=>{ const px=W.places[key]; const d=px&&TSWX.day(px,date); if(!d) return ""; return `<li>${wxIcon(d.c)}<span>${esc(t.places[key].name)}<small>${esc(TSWX.WMO[d.c]||"")}</small></span><span class="num">${Math.round(d.tmin)}° / ${Math.round(d.tmax)}°<small>${precipTxt(d.p,d.sn)}</small></span><span class="num">${windTxt(d.ws,d.wg,d.wd)}</span></li>`; }).join("")}</ul></div>`; }).join("")}</div>`:""}
   ${placeForecast(t,W,tripDates)}
   <div class="card" style="margin-top:14px"><h3>Drone flying</h3>
     <label class="small muted" for="drone-limit">Your drone's wind limit</label>
     <select id="drone-limit" class="field" style="margin-top:4px">${DRONES.map(([v,l])=>`<option value="${v}" ${S.droneLimit==v?"selected":""}>${esc(l)}</option>`).join("")}</select>
     <p class="small" style="margin-bottom:0"><span class="dpill d0">Good</span> calm enough with margin · <span class="dpill d1">Marginal</span> gusty, hazy, dark or very cold · <span class="dpill d2">No-fly</span> wind or gusts over your limit, rain, snow or fog. Wind aloft is forecast for 120 m. Check your drone's spec sheet and local rules: many national parks and nature reserves ban drones.</p>
   </div>
   <p class="small muted" style="margin-top:14px">Forecast data: Open-Meteo.com. Before driving, check official warnings: ${[...(t.links||[]).filter(l=>/vedur|weather|met|warn/i.test(l.title+l.url)),{title:"MeteoAlarm (Europe)",url:"https://meteoalarm.org"}].map(l=>`<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)}</a>`).join(" · ")}</p>`;
}
function placeForecast(t,W,tripDates){
  const keys=wxPoints(t).map(p=>p.key).filter(k=>W.places[k]);
  if(!keys.length) return "";
  if(!S.wxPlace||!keys.includes(S.wxPlace)){ const it=TSWX.itinerary(t).find(x=>W.places[x.key]&&tripDates.includes(x.date)); S.wxPlace=(it&&it.key)||keys[0]; }
  const px=W.places[S.wxPlace]; const dates=px.d.time;
  if(!S.wxDate||!dates.includes(S.wxDate)) S.wxDate=tripDates.find(d=>(t.days.find(x=>x.date===d).steps||[]).some(s=>s.place===S.wxPlace))||tripDates[0]||dates[0];
  const d=TSWX.day(px,S.wxDate), lim=S.droneLimit;
  const rows=[]; for(let hr=0;hr<24;hr++){ const i=TSWX.hourIndex(px,S.wxDate,String(hr).padStart(2,"0")+":00"); if(i<0) continue; rows.push({hr,i,dr:TSWX.drone(px,i,lim),night:!px.h.day[i]}); }
  // best drone window: longest run of Good, else Marginal, in daylight
  let best=null; for(const want of [0,1]){ let run=[]; const runs=[]; rows.forEach(r=>{ if(!r.night&&r.dr.lvl<=want) run.push(r); else { if(run.length) runs.push(run); run=[]; } }); if(run.length) runs.push(run);
    runs.sort((a,b)=>b.length-a.length); if(runs[0]){ best={want,from:runs[0][0].hr,to:runs[0][runs[0].length-1].hr+1}; break; } }
  const shown=S.wxNight||rows.every(r=>r.night)? rows : rows.filter(r=>!r.night);
  const names=keys.map(k=>[k,t.places[k].name]).sort((a,b)=>a[1].localeCompare(b[1]));
  return `<div class="section-head"><h2>Hour by hour</h2></div>
  <div class="card">
    <label class="small muted" for="wx-place">Place</label>
    <select id="wx-place" class="field" style="margin:4px 0 10px">${names.map(([k,n])=>`<option value="${esc(k)}" ${k===S.wxPlace?"selected":""}>${esc(n)}</option>`).join("")}</select>
    <div class="datechips" role="group" aria-label="Choose a date">${dates.map((ds,j)=>`<button data-wx-date="${ds}" aria-pressed="${ds===S.wxDate}" class="${tripDates.includes(ds)?"trip":""}" title="${tripDates.includes(ds)?"Trip day":""}"><span>${esc(fmtDay(ds,true).replace(/ \w+$/,""))}</span>${wxIcon(px.d.c[j])}<span class="mono">${Math.round(px.d.tmax[j])}°</span></button>`).join("")}</div>
    ${d?`<p class="small" style="margin:8px 0 0"><strong>${esc(fmtDay(S.wxDate,true))}</strong> · ${esc(TSWX.WMO[d.c]||"")} · ${Math.round(d.tmin)}° to ${Math.round(d.tmax)}° · gusts up to ${Math.round(d.wg)} m/s · sunrise ${esc(d.rise)}, sunset ${esc(d.set)}<br>
      Drone: ${best? `${best.want?"no fully good window; best marginal":"best window"} <strong class="mono">${String(best.from).padStart(2,"0")}:00–${String(best.to).padStart(2,"0")}:00</strong>` : "<strong>no flyable daylight hours</strong>"}</p>`:""}
    <div class="tablewrap"><table class="hourly"><thead><tr><th>Time</th><th>Sky</th><th>Temp (feels)</th><th>Wind/gust</th><th>Drone</th><th>Rain/snow</th></tr></thead><tbody>
      ${shown.map(({hr,i,dr,night})=>`<tr class="${night?"night":""}"><td class="mono">${String(hr).padStart(2,"0")}:00</td><td>${wxIcon(px.h.c[i])}</td><td class="mono">${Math.round(px.h.t[i])}° <span class="muted" title="Feels like">(${Math.round(px.h.ta[i])}°)</span></td><td class="mono">${windTxt(px.h.ws[i],px.h.wg[i],px.h.wd[i])}</td><td><span class="dpill d${dr.lvl}" title="${esc(dr.why.join(", "))}">${["Good","Marginal","No-fly"][dr.lvl]}</span>${dr.why.length?`<div class="small muted" style="white-space:normal;min-width:120px">${esc(dr.why.slice(0,2).join(", "))}</div>`:""}</td><td class="mono">${precipTxt(px.h.p[i],px.h.sn[i])}</td></tr>`).join("")}
    </tbody></table></div>
    <div class="row" style="margin-top:8px"><button class="linkbtn small" data-wx-night>${S.wxNight?"Hide night hours":"Show night hours"}</button></div>
  </div>`;
}

/* ---------- explore ---------- */
function placeOrder(t){
  const out=[]; const add=k=>{ if(k&&t.places[k]&&!t.places[k].waypoint&&!out.includes(k)) out.push(k); };
  (t.days||[]).forEach(d=>d.steps.forEach(s=>add(s.place))); (t.stays||[]).forEach(s=>add(s.place)); Object.keys(t.places||{}).forEach(add);
  return out;
}
function exploreLinks(t,p){
  const q=encodeURIComponent([p.name,p.area||t.region].filter(Boolean).join(", ")), ll=p.lat+","+p.lon;
  return [["Tripadvisor","Top things to do and reviews",`https://www.tripadvisor.com/Search?q=${q}`],
    ["Google Maps","Things to do nearby",`https://www.google.com/maps/search/things+to+do/@${ll},12z`],
    ["Google Maps","Restaurants and cafés nearby",`https://www.google.com/maps/search/restaurants/@${ll},14z`],
    ["Wikivoyage","Free travel guide",`https://en.wikivoyage.org/w/index.php?search=${q}`],
    ["Lonely Planet","Guides and highlights",`https://www.lonelyplanet.com/search?q=${q}`],
    ["Atlas Obscura","Hidden gems",`https://www.atlasobscura.com/search?q=${q}`],
    ["GetYourGuide","Tours and tickets",`https://www.getyourguide.com/s/?q=${q}`],
    ["Viator","Tours and tickets",`https://www.viator.com/searchResults/all?text=${q}`]];
}
function viewExplore(t){
  const keys=placeOrder(t), W=S.wx[t.id], today=todayISO();
  const dayOf={}; (t.days||[]).forEach(d=>d.steps.forEach(s=>{ (dayOf[s.place]=dayOf[s.place]||[]); if(!dayOf[s.place].includes(d.date)) dayOf[s.place].push(d.date); }));
  const R=S.placeResults;
  return `<div class="card">
    <h2 style="margin-bottom:4px">Add a place</h2>
    <p class="small" style="margin-top:0">Search a town, sight or landmark. Tripster adds it to this trip with its weather and links to the best things to see nearby.</p>
    <form data-place-search class="row" role="search"><input id="place-q" class="field" style="flex:1;min-width:180px" placeholder="e.g. Vík, Skógafoss, Lisbon" autocomplete="off" value="${esc(R&&R.q||"")}"><button class="btn primary" ${navigator.onLine?"":"disabled"}>Search</button></form>
    ${!navigator.onLine?`<p class="small muted">Searching needs a connection.</p>`:""}
    ${R?(R.busy?`<p class="small muted">Searching…</p>`:R.error?`<p class="small" style="color:var(--bad)">${esc(R.error)}</p>`:!R.items.length?`<p class="small muted">No places found. Try a different spelling or a nearby town.</p>`:
      `<ul class="results">${R.items.map((r,i)=>`<li><span><strong>${esc(r.name)}</strong><br><span class="small muted">${esc([r.admin1,r.country].filter(Boolean).join(", "))}</span></span>
        <span class="row"><select class="field" id="add-day-${i}" style="width:auto" aria-label="Add to day"><option value="">Just add to trip</option>${(t.days||[]).map(d=>`<option value="${esc(d.date)}">Add to ${esc(fmtDay(d.date,true))}</option>`).join("")}</select><button class="btn primary" data-add-place="${i}">Add</button></span></li>`).join("")}</ul>`):""}
  </div>
  ${exploreDays(t,keys,dayOf,W,today)}
  ${foodBlock(t)}
  ${exploreDiscover(t)}
  <div class="card" style="margin-top:14px"><div class="spread"><div><h3>Maps without signal</h3><p class="small" style="margin:0">Save these areas in Google Maps before you go.</p></div><button class="btn" data-go="offline">Offline maps</button></div></div>`;
}
/* Explore, one day at a time: the places on each day, then a few ideas that fit that day's plan. */
function exploreDays(t,keys,dayOf,W,today){
  if(!keys.length) return `<div class="section-head"><h2>Places on this trip</h2></div><div class="empty">No places yet. Search above to add your first one.</div>`;
  const days=(t.days||[]).filter(d=>d.steps.some(s=>t.places[s.place]&&!isStay(t,s.place)));
  if(!days.length) return `<div class="section-head"><h2>Places on this trip</h2><span class="small muted">${keys.length} places · tap one for things to see</span></div><div class="placelist">${keys.map(k=>placeCard(t,k,dayOf[k]||[],W,today)).join("")}</div>`;
  if(!S.openDays){ S.openDays={}; const on=days.find(d=>d.date===today); if(on) S.openDays[on.date]=true; }
  const ideas=assignIdeas(t);
  const stays=keys.filter(k=>isStay(t,k)), loose=keys.filter(k=>!isStay(t,k)&&!(dayOf[k]||[]).length);
  const grp=(d)=>{ const ks=[...new Set(d.steps.map(s=>s.place).filter(k=>t.places[k]&&!isStay(t,k)))]; const fit=dayFit(t,d); const I=ideas[d.date];
    const others=k=>(dayOf[k]||[]).filter(x=>x!==d.date);
    return `<details class="card daygrp" data-daygrp="${esc(d.date)}" style="border-left:5px solid ${esc(d.color||"var(--accent)")}" ${S.openDays[d.date]?"open":""}>
      <summary><span style="min-width:0"><span class="eyebrow">${esc(fmtDay(d.date,true))}</span><strong class="dg-title">${esc(d.title||"")}</strong><span class="small muted">${ks.length} place${ks.length===1?"":"s"} · ${esc(fit.short)}</span></span><span class="chev">${ICON.chev}</span></summary>
      <div class="placelist">${ks.map(k=>placeCard(t,k,others(k),W,today,true)).join("")}</div>
      <div class="ideas"><div class="spread"><h4 style="margin:0">Worth adding to this day</h4></div><p class="small muted" style="margin:2px 0 8px">${esc(fit.label)}</p>
      ${!I?(navigator.onLine?`<p class="small muted">Looking along your route…</p>`:`<p class="small muted">Ideas need a connection.</p>`):I.error?`<p class="small" style="color:var(--bad)">${esc(I.error)}</p>`:!I.items.length?`<p class="small muted">${fit.max<=1?"Nothing notable right on your way. This day is already well filled.":"Nothing well-known nearby that isn't already on your plan."}</p>`:`<div class="hscroll">${I.items.map(x=>ideaCard(t,x,d)).join("")}</div>`}</div>
      ${eatBlock(t,d)}
    </details>`; };
  return `<div class="section-head"><h2>Your days</h2><span class="small muted">${keys.length} places · open a day for its places and ideas</span></div>
    <div class="daygrps">${days.map(grp).join("")}</div>
    ${stays.length?`<details class="card daygrp" data-daygrp="stays" ${S.openDays.stays?"open":""}><summary><span><span class="eyebrow">Stays</span><strong class="dg-title">Where you sleep</strong><span class="small muted">${stays.length} place${stays.length===1?"":"s"}</span></span><span class="chev">${ICON.chev}</span></summary><div class="placelist">${stays.map(k=>placeCard(t,k,dayOf[k]||[],W,today)).join("")}</div></details>`:""}
    ${loose.length?`<details class="card daygrp" data-daygrp="loose" open><summary><span><span class="eyebrow">Not on a day yet</span><strong class="dg-title">Added places</strong><span class="small muted">${loose.length} place${loose.length===1?"":"s"}</span></span><span class="chev">${ICON.chev}</span></summary><div class="placelist">${loose.map(k=>placeCard(t,k,[],W,today)).join("")}</div></details>`:""}`;
}
function kmBetween(a,b){ const R=6371, r=Math.PI/180, dLa=(b.lat-a.lat)*r, dLo=(b.lon-a.lon)*r; const h=Math.sin(dLa/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dLo/2)**2; return 2*R*Math.asin(Math.min(1,Math.sqrt(h))); }
function dayRoute(t,d){ return (d.route&&d.route.length? d.route : d.steps.map(s=>s.place)).filter(k=>t.places[k]); }
// the cheapest place to slot a new stop into a day's route, as extra kilometres
function bestInsert(t,d,x){
  const r=dayRoute(t,d); if(!r.length) return null; const P=k=>t.places[k];
  if(r.length===1) return {a:r[0],b:null,extra:2*kmBetween(P(r[0]),x)};
  let best=null; for(let i=0;i<r.length-1;i++){ if(r[i]===r[i+1]) continue; const A=P(r[i]),B=P(r[i+1]); const e=kmBetween(A,x)+kmBetween(x,B)-kmBetween(A,B); if(!best||e<best.extra) best={a:r[i],b:r[i+1],extra:e}; }
  return best||{a:r[0],b:null,extra:2*kmBetween(P(r[0]),x)};
}
const ROADF=1.3, KMH=65; // straight line to road distance, and average driving speed
function driveMin(km){ return Math.round(km*ROADF/KMH*60); }
function fmtMin(m){ return m<60? m+" min" : Math.floor(m/60)+" h"+(m%60>=10?" "+(m%60)+" min":""); }
// How much room a day has: daylight (with an hour of twilight each side) not already used by the plan.
function dayFit(t,d){
  const dl=t.daylight; let L0=8*60,L1=20*60; if(dl&&mins(dl.sunrise)!=null&&mins(dl.sunset)!=null){ L0=mins(dl.sunrise)-60; L1=mins(dl.sunset)+60; }
  const times=d.steps.map(s=>mins(s.time)).filter(v=>v!=null), r=dayRoute(t,d);
  let km=0; for(let i=0;i<r.length-1;i++) km+=kmBetween(t.places[r[i]],t.places[r[i+1]]);
  const stops=new Set(r.filter(k=>!isStay(t,k))).size;
  let free;
  if(times.length>=2){ const a=Math.min(...times), b=Math.max(...times)+45; free=Math.max(0,Math.min(a,L1)-L0)+Math.max(0,L1-Math.max(b,L0)); }
  else free=(L1-L0)-stops*50-driveMin(km);
  free=Math.max(0,Math.round(free));
  if(free<45) return {free,max:1,maxKm:10,short:"packed day",label:"A packed day, so only a quick stop right on your way."};
  if(free<150) return {free,max:2,maxKm:45,short:`about ${fmtMin(free)} free`,label:`About ${fmtMin(free)} of daylight to spare: room for one or two short stops near your route.`};
  return {free,max:3,maxKm:110,short:`about ${fmtMin(free)} free`,label:`About ${fmtMin(free)} of daylight to spare, so there's room for a little more.`};
}
// Notable sights (Wikidata) in a box around one day's route. Ranked by how widely they're written about,
// the closest open signal to "everyone recommends it". Reviews are a tap away on each card.
// stop-sized places only: big features (volcanoes, glaciers, lakes, parks) sit on one centre point and
// would look "on your way" when they aren't really a stop
const IDEA_TYPES={Q34038:"Waterfall",Q150784:"Canyon",Q35509:"Cave",Q177380:"Hot spring",Q83471:"Geyser",Q40080:"Beach",Q23413:"Castle",Q16560:"Palace",Q839954:"Archaeological site",Q6017969:"Viewpoint",Q39715:"Lighthouse",Q2977:"Cathedral",Q33506:"Museum",Q207694:"Art museum",Q570116:"Sight",Q187223:"Lagoon",Q204324:"Crater lake",Q1210950:"Natural arch",Q107679:"Cliff",Q1107656:"Garden",Q676050:"Old town",Q16970:"Church",Q4989906:"Monument",Q1759852:"Glacial lagoon",Q3240715:"Crater",Q1440300:"Observation tower",Q174782:"Square",Q11303:"Skyscraper",Q22698:"Park",Q57821:"Fortification",Q2232001:"Hot spring pool",Q1060829:"Public bath"};
async function loadDayIdeas(t,d){
  const key=t.id+"|"+d.date; S.dayIdeas=S.dayIdeas||{}; if(S.dayIdeas[key]&&!S.dayIdeas[key].error) return;
  const r=dayRoute(t,d); if(!r.length) return; const fit=dayFit(t,d);
  const lats=r.map(k=>t.places[k].lat), lons=r.map(k=>t.places[k].lon), pad=Math.max(6,fit.maxKm/2);
  const mid=(Math.min(...lats)+Math.max(...lats))/2, dLa=pad/111, dLo=pad/(111*Math.max(.2,Math.cos(mid*Math.PI/180)));
  const box=[Math.min(...lons)-dLo,Math.min(...lats)-dLa,Math.max(...lons)+dLo,Math.max(...lats)+dLa].map(v=>v.toFixed(2));
  const ck="box2."+box.join(","); const hit=discCache(ck); if(hit){ S.dayIdeas[key]={items:hit}; render(); return; }
  if(!navigator.onLine) return;
  S.dayIdeas[key]={busy:true};
  const q=`SELECT ?item ?l ?d ?coord ?links ?img ?ty WHERE {
    SERVICE wikibase:box { ?item wdt:P625 ?coord. bd:serviceParam wikibase:cornerSouthWest "Point(${box[0]} ${box[1]})"^^geo:wktLiteral. bd:serviceParam wikibase:cornerNorthEast "Point(${box[2]} ${box[3]})"^^geo:wktLiteral. }
    VALUES ?ty { ${Object.keys(IDEA_TYPES).map(x=>"wd:"+x).join(" ")} } ?item wdt:P31 ?ty.
    ?item wikibase:sitelinks ?links. FILTER(?links >= 4)
    ?item rdfs:label ?l FILTER(lang(?l)="en")
    OPTIONAL{ ?item schema:description ?d FILTER(lang(?d)="en") } OPTIONAL{ ?item wdt:P18 ?img }
  } ORDER BY DESC(?links) LIMIT 120`;
  try{ const rows=await withTimeout(sparql(q),30000); const m={};
    rows.forEach(b=>{ const id=b.item.value.split("/").pop(); const c=(b.coord.value.match(/Point\(([-\d.e]+) ([-\d.e]+)\)/)||[]); if(!c[1]) return;
      const ty=b.ty.value.split("/").pop(); const links=+b.links.value; if(/^Q\d+$/.test(b.l.value)) return;
      if(!m[id]) m[id]={id,name:b.l.value,desc:b.d?b.d.value:"",lat:+c[2],lon:+c[1],links,img:b.img?b.img.value:"",type:IDEA_TYPES[ty]||"Sight"};
      else if(m[id].type==="Sight"&&IDEA_TYPES[ty]) m[id].type=IDEA_TYPES[ty]; });
    const items=Object.values(m).slice(0,60);
    // every name each place goes by (other languages, alternative names), so places already planned under
    // another name, like Gljúfrabúi for Gljúfrafoss, aren't suggested again
    if(items.length){ try{ const rows=await withTimeout(sparql(`SELECT ?item (GROUP_CONCAT(DISTINCT ?n;separator="|") AS ?ns) WHERE { VALUES ?item { ${items.map(x=>"wd:"+x.id).join(" ")} } { ?item rdfs:label ?n } UNION { ?item skos:altLabel ?n } } GROUP BY ?item`),20000);
      const by={}; rows.forEach(b=>{ by[b.item.value.split("/").pop()]=[...new Set(b.ns.value.split("|").map(normName).filter(Boolean))].slice(0,40); });
      items.forEach(x=>{ x.alts=by[x.id]||[]; }); }catch(e){} }
    discCache(ck,items); S.dayIdeas[key]={items}; }
  catch(e){ S.dayIdeas[key]={error:"Couldn't reach Wikidata just now. Open the day again in a minute."}; }
  render();
}
function normName(v){ return String(v||"").toLowerCase().replace(/ð/g,"d").replace(/þ/g,"th").replace(/æ/g,"ae").replace(/ø/g,"o").replace(/ß/g,"ss").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,""); }
function tripNames(t){ const set=new Set(); const add=v=>String(v||"").split(/,|\/|&|\band\b|\(|\)/).forEach(p=>{ const n=normName(p); if(n.length>2) set.add(n); });
  Object.values(t.places).forEach(p=>add(p.name)); (t.days||[]).forEach(d=>d.steps.forEach(st=>add(st.title))); return set; }
function onTrip(t,x){ const names=tripNames(t); if([x.name,...(x.alts||[])].some(n=>names.has(normName(n)))) return true;
  return Object.values(t.places).some(p=>kmBetween(p,x)<0.35); }
// each idea goes to the one day it fits best, so the same place isn't suggested twice
function assignIdeas(t){
  const out={}, best={}; const days=(t.days||[]);
  days.forEach(d=>{ const I=S.dayIdeas&&S.dayIdeas[t.id+"|"+d.date]; if(!I||!I.items) return; const fit=dayFit(t,d);
    I.items.forEach(x=>{ if(onTrip(t,x)) return; const ins=bestInsert(t,d,x); if(!ins||ins.extra>fit.maxKm) return;
      const score=Math.log(x.links+1)*10-ins.extra*0.35; if(!best[x.id]||ins.extra<best[x.id].ins.extra) best[x.id]={x,ins,score,date:d.date}; }); });
  days.forEach(d=>{ const I=S.dayIdeas&&S.dayIdeas[t.id+"|"+d.date]; if(!I) return; if(!I.items){ out[d.date]=I; return; }
    const fit=dayFit(t,d); out[d.date]={items:Object.values(best).filter(b=>b.date===d.date).sort((a,b)=>b.score-a.score).slice(0,fit.max).map(b=>Object.assign({},b.x,{ins:b.ins}))}; });
  return out;
}
/* Where to eat near a day's stops, from OpenStreetMap. OSM has no ratings, so "Best" means the
   independent places nearest your stops that mappers have recorded most fully; each links to its reviews. */
const OVERPASS=["https://overpass-api.de/api/interpreter","https://overpass.private.coffee/api/interpreter","https://maps.mail.ru/osm/tools/overpass/api/interpreter","https://overpass.kumi.systems/api/interpreter"];
async function overpass(q){ let err; for(const u of OVERPASS){ try{ const r=await withTimeout(fetch(u,{method:"POST",body:"data="+encodeURIComponent(q),headers:{"Content-Type":"application/x-www-form-urlencoded"}}),45000); if(!r.ok) throw new Error("Overpass "+r.status); return await r.json(); }catch(e){ err=e; } } throw err; }
function eatPlaces(t,d){ const seen=new Set(); return d.steps.map(s=>s.place).filter(k=>t.places[k]&&!t.places[k].waypoint&&!isStay(t,k)&&!seen.has(k)&&seen.add(k)).map(k=>Object.assign({key:k},t.places[k])).slice(0,6); }
async function loadEats(t,d){
  const key=t.id+"|"+d.date; S.eats=S.eats||{}; if(S.eats[key]&&!S.eats[key].error) return;
  const pts=eatPlaces(t,d); if(!pts.length) return;
  const ck="eat1."+pts.map(p=>p.lat.toFixed(3)+","+p.lon.toFixed(3)).join(";"); const hit=discCache(ck); if(hit){ S.eats[key]={items:hit}; render(); return; }
  if(!navigator.onLine) return; S.eats[key]={busy:true};
  const q=`[out:json][timeout:25];(${pts.map(p=>`nwr["amenity"~"^(restaurant|cafe|fast_food|food_court)$"]["name"](around:1200,${p.lat},${p.lon});`).join("")});out center tags 400;`;
  try{ const j=await overpass(q); const seen=new Set(); const items=[];
    (j.elements||[]).forEach(e=>{ const g=e.tags||{}; const lat=e.lat!=null?e.lat:e.center&&e.center.lat, lon=e.lon!=null?e.lon:e.center&&e.center.lon; if(lat==null) return;
      const name=g["name:en"]||g.name; const id=e.type+e.id; if(seen.has(id)) return; seen.add(id);
      let near=null, km=1e9; pts.forEach(p=>{ const k=kmBetween(p,{lat,lon}); if(k<km){ km=k; near=p.name; } });
      const cuisine=(g.cuisine||"").split(";").map(x=>x.trim().replace(/_/g," ")).filter(Boolean);
      const veg=g["diet:vegetarian"]||(cuisine.includes("vegetarian")?"yes":""), vgn=g["diet:vegan"]||(cuisine.includes("vegan")?"yes":"");
      const doc=(g.website||g["contact:website"]?2:0)+(g.opening_hours?1:0)+(cuisine.length?1:0)+(g.phone||g["contact:phone"]?.5:0)+(g.wikidata?3:0)+(g.amenity==="restaurant"?1.5:g.amenity==="cafe"?.5:0);
      items.push({name,lat:+lat.toFixed(5),lon:+lon.toFixed(5),near,km:+km.toFixed(2),cuisine:cuisine.slice(0,3),veg,vgn,chain:!!(g.brand||g["brand:wikidata"]),amenity:g.amenity,doc}); });
    const keep=items.sort((a,b)=>(b.doc-a.doc)||(a.km-b.km)).slice(0,120);
    discCache(ck,keep); S.eats[key]={items:keep}; }
  catch(e){ S.eats[key]={error:"Couldn't reach OpenStreetMap just now. Open the day again in a minute."}; }
  render();
}
function eatLabel(x){ if(x.vgn==="only") return ["Fully vegan","full"]; if(x.veg==="only") return ["Fully vegetarian","full"];
  if(x.vgn==="yes") return ["Vegan options","opt"]; if(x.veg==="yes") return ["Vegetarian options","opt"]; return null; }
function eatLists(items){
  const score=x=>x.doc*1.2-x.km*2.5-(x.chain?4:0);
  const best=items.filter(x=>!x.chain&&x.amenity!=="fast_food").sort((a,b)=>score(b)-score(a)).slice(0,5);
  const vegR=x=>(x.veg==="only"||x.vgn==="only"?6:0)+(x.vgn==="yes"?1:0)+score(x);
  const veg=items.filter(x=>x.veg==="only"||x.veg==="yes"||x.vgn==="only"||x.vgn==="yes").sort((a,b)=>vegR(b)-vegR(a)).slice(0,5);
  const vgnR=x=>(x.vgn==="only"?6:0)+score(x);
  const vegan=items.filter(x=>x.vgn==="only"||x.vgn==="yes").sort((a,b)=>vgnR(b)-vgnR(a)).slice(0,5);
  return {best,veg,vegan};
}
function eatBlock(t,d){
  if(!eatPlaces(t,d).length) return "";
  const key=t.id+"|"+d.date; const E=S.eats&&S.eats[key]; S.eatTab=S.eatTab||{};
  const tab=S.eatTab[key]||(t.food==="vegan"?"vegan":t.food==="vegetarian"?"veg":"best");
  const L=E&&E.items?eatLists(E.items):null;
  const tabs=[["best","Best nearby"],["veg","Vegetarian"],["vegan","Vegan"]];
  const list=L?L[tab]:[];
  const walk=km=>{ const m=Math.round(km*1.3/4.8*60); return m<2?"next door":m<=30?`${m} min walk`:`${Math.round(km*1.3)} km away`; };
  const p=eatPlaces(t,d)[0];
  return `<div class="eats"><div class="spread"><h4 style="margin:0">Where to eat</h4><span class="small muted">Near this day's stops</span></div>
    <div class="seg wide" role="group" aria-label="Food" style="margin:8px 0">${tabs.map(([k,l])=>`<button data-eat-tab="${k}" data-eat-key="${esc(key)}" aria-pressed="${tab===k}">${k!=="best"?`<i class="dot ${k}"></i>`:""}${l}${L?` <span class="muted">${L[k].length}</span>`:""}</button>`).join("")}</div>
    ${!E?(navigator.onLine?`<p class="small muted">Finding places to eat…</p>`:`<p class="small muted">Restaurant ideas need a connection.</p>`):E.busy?`<p class="small muted">Finding places to eat…</p>`:E.error?`<p class="small" style="color:var(--bad)">${esc(E.error)}</p>`
     :!list.length?`<p class="small muted">${tab==="best"?"No places to eat recorded near this day's stops.":`No ${tab==="vegan"?"vegan":"vegetarian"} places recorded near this day's stops yet.`} <a href="https://www.happycow.net/searchmap?s=3&amp;lat=${p.lat}&amp;lng=${p.lon}" target="_blank" rel="noopener">See HappyCow</a></p>`
     :`<ol class="eatlist">${list.map(x=>{ const lb=eatLabel(x); const q=encodeURIComponent(x.name+(t.region?" "+t.region:""));
        return `<li><div class="spread" style="align-items:baseline"><strong>${esc(x.name)}</strong><span class="small muted" style="flex:none">${esc(walk(x.km))}</span></div>
        <span class="small muted">${esc([x.cuisine.join(", "),x.amenity==="cafe"?"café":"","near "+x.near].filter(Boolean).join(" · "))}</span>
        <span class="eatmeta">${lb?`<span class="diet ${lb[1]}">${esc(lb[0])}</span>`:""}<a href="https://www.google.com/maps/search/${encodeURIComponent(x.name)}/@${x.lat},${x.lon},17z" target="_blank" rel="noopener">Google</a><a href="https://www.tripadvisor.com/Search?q=${q}" target="_blank" rel="noopener">Tripadvisor</a><a href="https://www.happycow.net/searchmap?s=3&amp;lat=${x.lat}&amp;lng=${x.lon}" target="_blank" rel="noopener">HappyCow</a></span></li>`; }).join("")}</ol>
       <p class="small muted" style="margin:6px 0 0">From OpenStreetMap. ${tab==="best"?"Ranked by distance and how fully each place is recorded, not by ratings; chains left out.":"Diet labels are added by mappers and can be out of date."} Check reviews and opening hours before you go.</p>`}
  </div>`;
}
function reviewLinks(t,x){ const q=encodeURIComponent(x.name+(t.region?" "+t.region:""));
  return `<span class="idea-links"><a href="https://www.tripadvisor.com/Search?q=${q}" target="_blank" rel="noopener">Tripadvisor</a><a href="https://www.google.com/maps/search/${encodeURIComponent(x.name)}/@${x.lat},${x.lon},14z" target="_blank" rel="noopener">Google reviews</a><a href="https://www.reddit.com/search/?q=${q}" target="_blank" rel="noopener">Reddit</a></span>`; }
function noImg(x){ return `<div class="noimg"><span>${esc((x.name||"?").slice(0,1))}</span></div>`; }
function ideaCard(t,x,d){
  const ins=x.ins, mins_=driveMin(ins.extra), A=t.places[ins.a], B=ins.b&&t.places[ins.b];
  const where=ins.extra<2? "Right on your way" : B&&A&&ins.a!==ins.b? `Between ${A.name} and ${B.name}` : A? `From ${A.name}`:"";
  return `<div class="sug">${x.img?`<img loading="lazy" alt="" src="${esc(thumb(x.img,360))}" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'noimg'}))">`:noImg(x)}
    <div class="sug-b"><span class="eyebrow">${esc(x.type)}</span><strong>${esc(x.name)}</strong>${x.desc?`<span class="small muted clamp2">${esc(x.desc)}</span>`:""}
    <span class="small">${esc(where)}${ins.extra>=2?` · <span class="mono">+${esc(fmtMin(mins_))}</span> drive`:""}</span>
    ${reviewLinks(t,x)}
    <div class="row" style="margin-top:6px"><button class="btn sm primary" data-idea-add="${esc(x.id)}" data-idea-day="${esc(d.date)}">Add to this day</button></div></div></div>`;
}
function insertIntoDay(t,d,key,name){
  const ins=bestInsert(t,d,t.places[key]);
  let ia=ins?d.steps.findIndex(s=>s.place===ins.a):-1; const ib=ins&&ins.b? d.steps.findIndex((s,j)=>j>ia&&s.place===ins.b) : -1;
  const pos= ib>=0? ib : ia>=0? ia+1 : d.steps.length;
  d.steps.splice(pos,0,{time:"",title:name,place:key,added:true});
  if(d.route&&d.route.length&&ins){ const j=d.route.findIndex((k,i)=>k===ins.a&&d.route[i+1]===ins.b); if(j>=0) d.route.splice(j+1,0,key); else d.route.push(key); }
  return ins;
}
function newPlaceKey(t,name){ let base=slug(name).replace(/-/g,"").toUpperCase().slice(0,12)||"PLACE", key=base, i=2; while(t.places[key]) key=base+(i++); return key; }
function ideasClick(el){
  const t=trip(); if(!t) return false;
  if(el.dataset.eatTab){ S.eatTab=S.eatTab||{}; S.eatTab[el.dataset.eatKey]=el.dataset.eatTab; const y=window.scrollY; render(); window.scrollTo(0,y); return true; }
  if(el.dataset.ideaAdd){ const d=(t.days||[]).find(x=>x.date===el.dataset.ideaDay); const I=S.dayIdeas&&Object.values(S.dayIdeas).find(v=>v.items&&v.items.some(x=>x.id===el.dataset.ideaAdd)); const x=I&&I.items.find(y=>y.id===el.dataset.ideaAdd); if(!d||!x) return true;
    const key=newPlaceKey(t,x.name); t.places[key]={name:x.name,lat:x.lat,lon:x.lon,area:t.region||"",added:true};
    insertIntoDay(t,d,key,x.name); persistTrip(t); const y=window.scrollY; render(); window.scrollTo(0,y); ensureWx(t,true); toast(`Added ${x.name} to ${fmtDay(d.date,true)}`); return true; }
  return false;
}
function placeCard(t,k,dates,W,today,inDay){
  const p=t.places[k]; const px=W&&W.places[k];
  let now=""; if(px){ const date=px.d.time.includes(today)?today:null; if(date){ const hh=String(new Date().getHours()).padStart(2,"0")+":00"; const i=TSWX.hourIndex(px,date,hh); if(i>=0) now=`<span class="row small" style="gap:4px">${wxIcon(px.h.c[i])}<span class="mono">${Math.round(px.h.t[i])}°</span></span>`; } }
  const near=S.nearby[k];
  return `<details class="card place" data-place="${esc(k)}" ${S.openPlace===k?"open":""}>
    <summary><span style="min-width:0"><strong>${esc(p.name)}</strong><br><span class="small muted">${esc(inDay? (dates.length?"Also on "+dates.map(d=>fmtDay(d,true)).join(", "):(p.area||"")) : dates.length? dates.map(d=>fmtDay(d,true)).join(", ") : (p.area||"Not on a day yet"))}</span></span><span class="row" style="gap:10px;flex-wrap:nowrap">${now}<span class="chev">${ICON.chev}</span></span></summary>
    <div class="links">${exploreLinks(t,p).map(([a,b,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener"><span>${esc(a)}<small>${esc(b)}</small></span><span class="ext">${ICON.ext}</span></a>`).join("")}</div>
    <div class="row" style="margin-top:12px"><button class="btn" data-near="${esc(k)}" ${navigator.onLine||near?"":"disabled"}>${near?"Refresh nearby sights":"Nearby sights on Wikipedia"}</button><a class="btn" href="${gmapsPlace(p)}" target="_blank" rel="noopener">${ICON.map} Map</a><button class="btn" data-wx-place-go="${esc(k)}">Weather</button>
      ${p.added?`<button class="btn" data-remove-place="${esc(k)}">${S.confirm==="place:"+k?"Tap again to remove":"Remove"}</button>`:""}</div>
    ${near?(near.busy?`<p class="small muted">Looking nearby…</p>`:near.error?`<p class="small" style="color:var(--bad)">${esc(near.error)}</p>`:`<ul class="near">${near.items.length?near.items.map(n=>`<li><a href="https://en.wikipedia.org/?curid=${n.id}" target="_blank" rel="noopener">${esc(n.title)}</a> <span class="small muted mono">${n.km} km</span></li>`).join(""):`<li class="muted">Nothing listed within 10 km.</li>`}</ul>`):""}
  </details>`;
}
async function searchPlaces(q){
  q=(q||"").trim(); if(q.length<2) return;
  S.placeResults={q,busy:true,items:[]}; render();
  try{ const r=await fetch("https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&format=json&name="+encodeURIComponent(q)); const j=await r.json();
    S.placeResults={q,items:(j.results||[]).map(x=>({name:x.name,lat:x.latitude,lon:x.longitude,admin1:x.admin1,country:x.country}))}; }
  catch(e){ S.placeResults={q,items:[],error:"Couldn't search right now. Check your connection."}; }
  render(); const inp=$("#place-q"); if(inp) inp.blur();
}
function addPlace(i){
  const t=trip(), r=S.placeResults&&S.placeResults.items[i]; if(!t||!r) return;
  const sel=$("#add-day-"+i), date=sel?sel.value:"";
  let base=slug(r.name).replace(/-/g,"").toUpperCase().slice(0,12)||"PLACE", key=base, n=2; while(t.places[key]) key=base+(n++);
  t.places[key]={name:r.name,lat:r.lat,lon:r.lon,area:[r.admin1,r.country].filter(Boolean).join(", "),added:true};
  if(!t.region&&r.country) t.region=r.country;
  if(date){ const d=t.days.find(x=>x.date===date); if(d) d.steps.push({time:"",title:r.name,place:key}); }
  persistTrip(t); S.placeResults=null; S.openPlace=key; render(); toast("Added "+r.name); ensureWx(t,true);
  setTimeout(()=>{ const el=document.querySelector(`.place[data-place="${CSS.escape(key)}"]`); if(el) el.scrollIntoView({block:"center",behavior:"smooth"}); },60);
}
function removePlace(k){
  const t=trip(); if(!t||!t.places[k]) return;
  if(S.confirm!=="place:"+k){ S.confirm="place:"+k; render(); return; }
  delete t.places[k]; (t.days||[]).forEach(d=>{ d.steps=d.steps.filter(s=>s.place!==k); if(d.route) d.route=d.route.filter(x=>x!==k); });
  S.confirm=null; S.openPlace=null; persistTrip(t); render(); toast("Removed");
}
async function nearby(k){
  const t=trip(), p=t&&t.places[k]; if(!p) return;
  S.nearby[k]={busy:true}; S.openPlace=k; render();
  try{ const r=await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${p.lat}%7C${p.lon}&gsradius=10000&gslimit=15&format=json&origin=*`); const j=await r.json();
    const items=((j.query&&j.query.geosearch)||[]).filter(x=>x.dist>300).map(x=>({id:x.pageid,title:x.title,km:(x.dist/1000).toFixed(1)}));
    S.nearby[k]={items}; saveJSON("ts.near",S.nearby); }
  catch(e){ S.nearby[k]={error:"Couldn't reach Wikipedia. Check your connection."}; }
  render();
}

/* ---------- home ---------- */
function greeting(){ const h=new Date().getHours(); return h<5?"Good evening":h<12?"Good morning":h<18?"Good afternoon":"Good evening"; }
const HERO_ART=`<svg class="hero-art" viewBox="0 0 400 220" aria-hidden="true"><g fill="none" stroke="rgba(255,255,255,.10)" stroke-width="1.5"><circle cx="320" cy="60" r="40"/><circle cx="320" cy="60" r="72"/><circle cx="320" cy="60" r="104"/><circle cx="320" cy="60" r="136"/><circle cx="320" cy="60" r="168"/></g><g class="route"><path d="M40 200 C 110 140, 150 210, 215 150 S 290 90, 320 72" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="3" stroke-dasharray="1 10" stroke-linecap="round"/><circle cx="40" cy="200" r="6" fill="#fff"/><circle cx="215" cy="150" r="4" fill="#fff" opacity=".8"/></g><path d="M320 30a18 18 0 0 1 18 18c0 14-18 32-18 32s-18-18-18-32a18 18 0 0 1 18-18z" fill="#F2B200"/><circle cx="320" cy="48" r="6.5" fill="#0B5F73"/></svg>`;
function tripCard(x,past,by){
  const dd=daysUntil(x.start), de=daysUntil(x.end);
  const todo=[...(x.bookings||[]).map(b=>statusFor(x,"booking",b)),...(x.transport||[]).map(b=>statusFor(x,"transport",b)),...(x.stays||[]).map(b=>statusFor(x,"stay",b))].filter(s=>s==="todo").length;
  const al=(S.alerts[x.id]||[]).length, places=Object.values(x.places||{}).filter(p=>!p.waypoint).length;
  const when=past?"Past trip":dd>1?`In ${dd} days`:dd===1?"Tomorrow":de>=0?"On now":"Past trip";
  return `<button class="card tripcard ${past?"past":""}" data-open="${esc(x.id)}">
    <span class="tc-top"><span class="eyebrow">${when}</span>${al?`<span class="pill s-alert">${al} weather alert${al>1?"s":""}</span>`:""}</span>
    <h3 style="margin:2px 0">${esc(x.title)}</h3>
    <span class="small mono muted">${esc(fmtDay(x.start,true))} – ${esc(fmtDay(x.end,true))} ${pd(x.end)?pd(x.end).y:""}</span>
    <span class="tc-stats small"><span>${(x.days||[]).length} days</span><span>${places} places</span><span>${todo?`${todo} to book`:"All booked"}</span>${by?`<span>Planned by ${esc(by)}</span>`:""}</span></button>`;
}
function tripSections(ids,upcoming,past,all){
  const me=myEmail(); const order=[...upcoming,...past];
  if(!me||!Object.keys(S.index).length){
    return `<div class="section-head"><h2>Your trips</h2>${ids.length?`<span class="small muted">Saved on this device</span>`:""}</div>
    ${ids.length? `<div class="grid tripgrid">${[...upcoming.map(id=>tripCard(all[id],false)),...past.map(id=>tripCard(all[id],true))].join("")}</div>` : `<div class="empty">${S.loaded?"No trips yet. Plan one below.":"Loading…"}</div>`}`;
  }
  const isPast=id=>(all[id]&&(all[id].end||"")<todayISO());
  const planned=order.filter(id=>!S.index[id]||S.index[id].owner===me);
  const partFull=order.filter(id=>S.index[id]&&S.index[id].owner!==me);
  const records=Object.keys(S.index).filter(id=>S.index[id].owner!==me&&!fullAccess(id)).sort((a,b)=>(S.index[b].summary.start||"").localeCompare(S.index[a].summary.start||""));
  return `<div class="section-head"><h2>Trips you planned</h2></div>
    ${planned.length?`<div class="grid tripgrid">${planned.map(id=>tripCard(all[id],isPast(id))).join("")}</div>`:`<div class="empty">${S.loaded?"None yet. Plan one below.":"Loading…"}</div>`}
    ${partFull.length||records.length?`<div class="section-head"><h2>Trips you were part of</h2><span class="small muted">Full details until a trip ends, then a record</span></div>
    <div class="grid tripgrid">${partFull.map(id=>tripCard(all[id],isPast(id),plannerName(S.index[id]))).join("")}${records.map(id=>recordCard(id,S.index[id])).join("")}</div>`:""}`;
}
function myBalanceLine(x){ const me=myEmail(); const b=x.balances&&x.balances[me]; if(b==null) return ""; return b>0?`You were owed ${fmtMoney(b,x.currency)}`:b<0?`You owed ${fmtMoney(-b,x.currency)}`:"You were settled up"; }
function plannerName(x){ const p=(x.summary.people||[]).find(q=>q.email===x.owner); return p? p.name : x.owner.split("@")[0]; }
function recordCard(id,x){ const s=x.summary||{};
  return `<button class="card tripcard past" data-record="${esc(id)}">
    <span class="tc-top"><span class="eyebrow">Trip record</span></span>
    <h3 style="margin:2px 0">${esc(s.title||"Trip")}</h3>
    <span class="small mono muted">${esc(fmtDay(s.start,true))} – ${esc(fmtDay(s.end,true))} ${pd(s.end)?pd(s.end).y:""}</span>
    <span class="tc-stats small"><span>Planned by ${esc(plannerName(x))}</span><span>${(s.places||[]).length} places</span>${myBalanceLine(x)?`<span>${esc(myBalanceLine(x))}</span>`:""}</span></button>`; }
function viewRecord(){
  const id=S.recordId, x=S.index[id]; if(!x) return `<div class="empty">This record isn't available.</div>`;
  const s=x.summary||{}, ps=s.people||[], cur=x.currency||"GBP"; const nm=k=>{ const p=ps.find(q=>q.email===k||("n:"+slug(q.name))===k); return p?p.name:(k||"").replace(/^n:/,"").split("@")[0]; };
  return `<div class="card"><div class="eyebrow">Trip record</div><h2 style="margin:4px 0">${esc(s.title)}</h2>
     <p class="small mono muted" style="margin:0">${esc(fmtDay(s.start,true))} – ${esc(fmtDay(s.end,true))} ${pd(s.end)?pd(s.end).y:""}${s.region?" · "+esc(s.region):""} · ${s.days||0} ${s.days===1?"day":"days"}</p>
     <p style="margin:10px 0 0">Planned by <strong>${esc(plannerName(x))}</strong> · with ${esc(ps.filter(p=>p.email!==x.owner).map(p=>p.name).join(", ")||"no one else")}</p></div>
   ${(s.places||[]).length?`<div class="section-head"><h2>Places</h2></div><div class="chips">${s.places.map(p=>`<span class="chip">${esc(p)}</span>`).join("")}</div>`:""}
   ${x.balances?`<div class="section-head"><h2>Final balances</h2>${x.spent?`<span class="small muted">Trip spend ${fmtMoney(x.spent,cur)}</span>`:""}</div>
     <div class="card"><table class="baltable"><tbody>${Object.entries(x.balances).map(([k,b])=>`<tr><td>${esc(nm(k))}${k===myEmail()?` <span class="small muted">(you)</span>`:""}</td><td class="mono" style="text-align:right;color:${b>0?"var(--ok)":b<0?"var(--bad)":"inherit"}">${b>0?"was owed ":b<0?"owed ":"settled"}${b?fmtMoney(Math.abs(b),cur):""}</td></tr>`).join("")}</tbody></table></div>`:""}
   <p class="small muted" style="margin-top:14px">The full plan, bookings and expenses stay with ${esc(plannerName(x))}, who planned this trip. Everyone else keeps this record.</p>`;
}

const PROMPT=`Plan a trip for me and give me the result as a Tripster trip file.

My trip:
- Destination(s): [e.g. Porto and Lisbon]
- Dates: [start date] to [end date]
- Travellers: [names]
- Interests and pace: [e.g. food, viewpoints, easy walks, no early starts]
- Already booked: [flights, stays, tours with times and references, or "nothing yet"]
- Budget and currency: [e.g. mid-range, GBP]

Reply with ONE JSON file named <trip-id>.trip.json, in exactly this format:

${JSON.stringify(TEMPLATE,null,2)}

Rules:
- "format" is "trip-planner/1". "id" is lowercase words joined by dashes, ending with the year.
- Every place in "places" has real latitude and longitude. Give each a short CAPS key and use that key in days, stays and transport. Mark towns that only shape a driving route with "waypoint": true.
- Dates are YYYY-MM-DD; times are 24-hour HH:MM local time.
- "status" is todo, booked, paid or optional. Use booked or paid only for things I told you are booked.
- Give each day 3 to 8 timed steps. "next" says how to reach the following step, e.g. "Drive 40 min". Mark a nice-to-have step "maybe": true; it shows as optional on the timeline and the map.
- Add "bookBy" dates for anything that sells out, and real booking links in "url".
- Give every booking its official booking page in "url"; for meals, list other good restaurants in "options" ([{"title","url","note"}]).
- Put nice-to-haves in "extras" ([{"id","title","when","date","time","notes","url"}]) or mark bookings "status":"optional", not in the days.
- Include a packing "checklist", local "notes" (emergency number, driving and safety tips) and useful "links".
- Add "getaround": one entry per town or city we stay in, with how to get from the airport or station ("fromAirport": mode, how, mins, cost), the transport card or pass to buy ("pass"), the taxi and transport "apps" that work there, practical "tips" and scams or mistakes to "avoid". Give "lat" and "lon" for each city.
- Add "services": hand-picked fuel stations, supermarkets and restaurants along the route, each with "name", "kind" ("fuel", "grocery" or "food"), "lat", "lon", optional "hours", "note" (e.g. "Last fuel for 100 km") and "days" (the dates it matters).
- Add "apps": the apps worth installing before the trip (parking, transport, taxis, maps), each with "name", "kind" (e.g. "Parking"), "what" (one line), and its official "ios" (apps.apple.com) and "android" (play.google.com) store links.
- Add "dishes": 8 to 15 dishes, sweets and drinks each place is famous for, with "what" (one line), "veg" (true or false), "city", and "where": 1 to 3 well-reviewed places to eat it, each with real "lat", "lon", "why" and "price" (€ to €€€€). Prefer places near our stops.`;
function planBlock(){
  return `<div class="grid cols-3 plan">
   <div class="card plan-main"><div class="eyebrow" style="color:var(--accent)">Recommended</div><h3>Build it with suggestions</h3>
     <p class="small">Pick a country and dates, choose from the places most people recommend, and Tripster lays out your days, with places to eat that suit you.</p>
     <div class="row"><button class="btn primary" data-open-builder>Start planning</button></div>
     <p class="small muted" style="margin:0">Ideas come from Wikivoyage (written by travellers), Wikidata and OpenStreetMap. Every place links to Tripadvisor, Google and Reddit reviews.</p></div>
   <div class="card"><div class="eyebrow">Or</div><h3>Upload a trip file</h3>
     <p class="small">Save the reply as a file ending in <span class="mono">.trip.json</span> and upload it, or paste the text straight in. Uploading a file with the same trip id updates that trip.</p>
     <div class="row"><label class="btn" for="file-in" style="cursor:pointer">Upload trip file</label><input type="file" id="file-in" accept=".json,application/json,text/plain" hidden><button class="btn" data-toggle-paste>Paste text</button></div>
     <div id="paste-box" hidden><label for="paste-in" class="small muted">Paste the trip file text</label><textarea id="paste-in" spellcheck="false"></textarea><div class="row" style="margin-top:8px"><button class="btn primary" data-load-paste>Load trip</button></div></div>
     <p id="load-msg" class="small" role="status" style="color:var(--bad)"></p></div>
   <div class="card"><div class="eyebrow">Or</div><h3>Ask an AI assistant to plan it</h3>
     <p class="small">Copy this prompt into Claude, ChatGPT or Gemini, fill in the brackets, and it replies with a trip file. Already planned a trip with Claude? Just ask it for "a Tripster trip file".</p>
     <details><summary class="small" style="cursor:pointer;font-weight:700">Show the prompt</summary><pre class="code">${esc(PROMPT)}</pre></details>
     <div class="row"><button class="btn" data-copy-prompt>Copy prompt</button><button class="btn" data-save="template">Example file</button></div></div>
  </div>
  <details class="card" style="margin-top:14px"><summary>How trip files work</summary>
    <p>A trip file is a small text file (JSON) that lists a trip's places, stays, travel, bookings and day plans. Anyone with the app link can make one: with an AI assistant using the prompt above, or by editing the example file in any text editor.</p>
    <ul class="small" style="padding-left:18px;display:grid;gap:4px">
      <li><strong>places</strong>: every spot on the trip, each with a short key, a name, latitude and longitude. Towns that only shape a driving route get <span class="mono">"waypoint": true</span>.</li>
      <li><strong>days</strong>: one entry per date with timed <strong>steps</strong> that point at places. A step can link a booking.</li>
      <li><strong>stays</strong>, <strong>transport</strong> and <strong>bookings</strong>: each has a status of <span class="mono">todo</span>, <span class="mono">booked</span>, <span class="mono">paid</span> or <span class="mono">optional</span>, plus optional cost, reference, booking link and "book by" date.</li>
      <li><strong>checklist</strong>, <strong>notes</strong> and <strong>links</strong>: packing list, local tips and useful websites.</li>
      <li>Optional <strong>region</strong> (e.g. "Portugal") sharpens the Explore links. Weather and Explore work from the places' coordinates.</li>
    </ul>
    <pre class="code">${esc(JSON.stringify(TEMPLATE,null,2))}</pre></details>`;
}
/* Start fresh: wipe this device, and for a signed-in account, delete every trip the account planned
   (with its ticks, expenses and change log), its trip stories and its saved name. The sign-in itself stays.
   Trips you were only part of can't be deleted by you; they stay until their planner removes you. */
function viewReset(){
  const u=CLOUD.user&&verified()? CLOUD.user : null; const me=myEmail();
  const planned=Object.entries(S.index||{}).filter(([id,x])=>x.owner===me);
  const partOf=Object.entries(S.index||{}).filter(([id,x])=>x.owner!==me);
  const local=Object.values(allTrips()).filter(t=>!(S.index||{})[t.id]);
  const R=S.reset||{};
  if(R.done) return `<div class="card" style="max-width:640px"><h2 style="margin-top:0">All cleared</h2><p>${esc(R.done)}</p><div class="row"><button class="btn primary" data-reset-finish>Back to a fresh Tripster</button></div></div>`;
  return `<div class="card" style="max-width:720px"><div class="eyebrow">Start fresh</div><h2 style="margin:4px 0 10px">Reset Tripster${u?" for "+esc(u.email):" on this device"}</h2>
    <p>This removes:</p>
    <ul class="small" style="line-height:1.6">
      <li><strong>Everything on this device:</strong> ${local.length+Object.keys(S.index||{}).length} trip${local.length+Object.keys(S.index||{}).length===1?"":"s"}, booking ticks, expenses, saved weather, trip stories you kept, your name and settings.</li>
      ${u?`<li><strong>From your account:</strong> ${planned.length?`the ${planned.length} trip${planned.length===1?"":"s"} you planned (${planned.map(([,x])=>esc(x.summary&&x.summary.title||"trip")).join(", ")}), with their ticks, expenses and change log. <strong>They disappear for everyone you shared them with too.</strong>`:"no trips you planned."} Your trip story links stop working.</li>`:`<li>You're not signed in, so nothing online is touched.</li>`}
      ${u&&partOf.length?`<li><strong>Not removed:</strong> ${partOf.map(([,x])=>esc(x.summary&&x.summary.title||"trip")).join(", ")}, which someone else planned. Ask them to take you off it.</li>`:""}
    </ul>
    ${u?`<p class="small muted">Your sign-in (${esc(u.email)} and password) stays, so you can start again straight away.</p>`:""}
    <p class="small"><strong>This can't be undone.</strong> To keep a copy first, use <em>Save backup</em> on the home page, or <em>Export full trip file</em> inside a trip.</p>
    <div class="form" style="max-width:340px"><div><label for="reset-confirm">Type RESET to confirm</label><input id="reset-confirm" autocomplete="off" value=""></div></div>
    ${R.busy?`<p class="small">${esc(R.busy)}</p>`:""}${R.error?`<p class="small" style="color:var(--bad)">${esc(R.error)}</p>`:""}
    <div class="row" style="margin-top:12px"><button class="btn danger" data-reset-go ${R.busy?"disabled":""}>Delete everything and start fresh</button><button class="btn" data-home>Cancel</button></div></div>`;
}
async function doReset(){
  const box=$("#reset-confirm"); if(!box||box.value.trim().toUpperCase()!=="RESET"){ S.reset={error:"Type RESET in the box to confirm."}; render(); return; }
  const me=myEmail(); let removed=0, failed=0;
  if(CLOUD.ready&&CLOUD.user&&verified()){
    const {fs,db}=CLOUD; S.reset={busy:"Deleting your trips online…"}; render();
    Object.keys(CLOUD.subs||{}).forEach(k=>{ try{ CLOUD.subs[k](); }catch(e){} delete CLOUD.subs[k]; }); if(CLOUD.tripSub){ try{ CLOUD.tripSub(); }catch(e){} CLOUD.tripSub=null; }
    const planned=Object.entries(S.index||{}).filter(([id,x])=>x.owner===me).map(([id])=>id);
    for(const id of planned){
      try{
        // children first (the rules check the trip's record), then the trip, then its record
        for(const sub of ["status","expenses","activity"]){ try{ const snap=await fs.getDocs(fs.collection(db,"trips",id,sub)); await Promise.all(snap.docs.map(d=>fs.deleteDoc(d.ref).catch(()=>{}))); }catch(e){} }
        await fs.deleteDoc(fs.doc(db,"trips",id)).catch(()=>{});
        await fs.deleteDoc(fs.doc(db,"tripIndex",id)); removed++;
      }catch(e){ failed++; }
    }
    const sids=Object.values(loadJSON("ts.storyIds")||{}); for(const sid of sids){ await fs.deleteDoc(fs.doc(db,"stories",sid)).catch(()=>{}); }
    try{ await CLOUD.am.updateProfile(CLOUD.user,{displayName:""}); }catch(e){}
  }
  S.reset={busy:"Clearing this device…"}; render();
  try{ Object.keys(localStorage).filter(k=>/^(tp|ts)\./.test(k)).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear(); }catch(e){}
  try{ if(window.caches){ const ks=await caches.keys(); await Promise.all(ks.filter(k=>!/shell|tripster-v/i.test(k)).map(k=>caches.delete(k))); } }catch(e){}
  S.reset={done: (removed?`Deleted ${removed} trip${removed===1?"":"s"} from your account and `:"")+"cleared everything on this device."+(failed?` ${failed} trip${failed===1?"":"s"} couldn't be deleted online; check your connection and run Start fresh again.`:"")};
  render();
}
function viewHome(){
  const all=allTrips(), today=todayISO();
  const ids=Object.keys(all).sort((a,b)=>(all[a].start||"").localeCompare(all[b].start||""));
  const upcoming=ids.filter(id=>(all[id].end||"")>=today), past=ids.filter(id=>(all[id].end||"")<today).reverse();
  const next=upcoming[0]&&all[upcoming[0]], name=S.userName;
  let lead;
  if(!S.loaded) lead="Loading your trips…";
  else if(next){ const dd=daysUntil(next.start); const al=(S.alerts[next.id]||[]).length;
    lead = (dd>1? `${esc(next.title)} starts in <strong>${dd} days</strong>.` : dd===1? `${esc(next.title)} starts <strong>tomorrow</strong>.` : `You're on <strong>${esc(next.title)}</strong>. Have a great day out there.`) + (al?` <strong>${al} weather alert${al>1?"s":""}</strong> for your trip.`:""); }
  else lead="Where to next? Add a trip and Tripster lays it all out: bookings, stays, day maps, weather and the best things to see.";
  return `${accountBar()}${incomingCard()}<section class="hero">${HERO_ART}<div class="hero-in">
      <p class="hello">${esc(greeting())}${name?", "+esc(name):""}</p>
      <h1 class="hero-h">${name? (next&&daysUntil(next.start)<=0?"Enjoy the trip.":"Ready for the road?") : "Welcome to Tripster"}</h1>
      <p class="hero-lead">${lead}</p>
      ${next?`<div class="row"><button class="btn sun" data-open="${esc(next.id)}">Open ${esc(next.title)}</button></div>`:S.loaded?`<div class="row"><button class="btn sun" data-scroll-plan>Plan your first trip</button></div>`:""}
      ${!name&&!CLOUD.user&&!S.renaming?`<form class="namebox" data-name-form><label for="name-in">${name?"Change your name":"What should we call you?"}</label><div class="row"><input id="name-in" autocomplete="given-name" placeholder="Your first name" value="${esc(name)}"><button class="btn sun">Save</button></div></form>`:""}
    </div></section>
    ${tripSections(ids,upcoming,past,all)}
    ${stories().length?`<div class="section-head"><h2>Trip stories from friends</h2></div><div class="grid tripgrid">${stories().map((st,i)=>`<button class="card tripcard past" data-story="${i}"><span class="eyebrow">Trip story${st.by?` from ${esc(st.by)}`:""}</span><h3 style="margin:2px 0">${esc(st.title)}</h3><span class="small mono muted">${esc(fmtDay(st.start,true))} – ${esc(fmtDay(st.end,true))} ${pd(st.end)?pd(st.end).y:""}</span><span class="tc-stats small"><span>${st.days.length} days</span><span>${st.days.reduce((a,d)=>a+d.p.length,0)} places</span></span></button>`).join("")}</div>`:""}
    <div class="section-head" id="plan"><h2>Plan a new trip</h2><span class="small muted">Three ways to start</span></div>
    ${planBlock()}
    <footer class="homefoot">
      <details><summary>Install on this device</summary><div style="margin-top:8px">${installCard()}</div></details>
      <span class="dot">·</span><button class="linkbtn" data-save="backup">Save backup</button>
      <span class="dot">·</span><label class="linkbtn" for="backup-in" style="cursor:pointer">Restore backup</label><input type="file" id="backup-in" accept=".json,application/json" hidden>
      <span class="dot">·</span><button class="linkbtn" data-alerts>Weather alerts: ${S.alertsOn?"on":"off"}</button>
      <span class="dot">·</span><button class="linkbtn" data-reset-open>Start fresh</button>
      <p class="small muted" style="flex-basis:100%;margin:6px 0 0">Trips are saved on this device${fbConfig()?"; shared trips also sync to your group":""}. Tripster goes online only for weather, places, travel guides${fbConfig()?" and shared trips":""}.</p>
    <p class="small muted" style="margin:8px 0 0">Tripster ${APP_VERSION}</p></footer>`;
}
function createTrip(f){
  const title=f.title.value.trim(), start=f.start.value, end=f.end.value, msg=$("#nt-msg");
  if(!title||!start||!end){ msg.textContent="Add a name and both dates."; return; }
  if(end<start){ msg.textContent="The end date is before the start date."; return; }
  const n=Math.round((dateObj(end)-dateObj(start))/864e5)+1; if(n>90){ msg.textContent="Keep it to 90 days or fewer."; return; }
  let id=slug(title)+"-"+start.slice(0,4), k=2; while(allTrips()[id]) id=slug(title)+"-"+start.slice(0,4)+"-"+(k++);
  const COLS=["#7B3FA0","#D9480F","#C2185B","#1565C0","#5D4037","#B71C1C","#37474F","#0B5F73","#2E7D32"];
  const days=[]; for(let i=0;i<n;i++) days.push({date:addDays(start,i),title:"Day "+(i+1),color:COLS[i%COLS.length],steps:[]});
  const t={format:"trip-planner/1",id,title,start,end,travellers:f.who.value.split(",").map(s=>s.trim()).filter(Boolean),currency:"GBP",region:"",places:{},stays:[],transport:[],bookings:[],days,checklist:[],notes:[],links:[]};
  persistTrip(t); S.status[id]={}; openTrip(id,"explore"); toast("Trip created. Add your first places.");
}

/* ---------- extra event handling ---------- */
async function moreClicks(el){
  if(await cloudClick(el)) return true;
  if(await builderClick(el)) return true;
  if(await discoverClick(el)) return true;
  if(ideasClick(el)) return true;
  if(extraClick(el)) return true;
  if(foodClick(el)) return true;
  if(el.hasAttribute("data-maps-save")){ const t=trip(); if(t) saveMaps(t); return true; }
  if(el.hasAttribute("data-maps-cancel")){ if(S.mapDl) S.mapDl.cancel=true; return true; }
  if(el.hasAttribute("data-reset-open")){ S.reset={}; S.screen="reset"; render(); window.scrollTo({top:0}); return true; }
  if(el.hasAttribute("data-reset-go")){ doReset(); return true; }
  if(el.hasAttribute("data-reset-finish")){ location.href=location.pathname; return true; }
  const t=trip();
  if(el.hasAttribute("data-copy-prompt")){ try{ await navigator.clipboard.writeText(PROMPT); toast("Prompt copied. Paste it into your AI assistant."); }catch(e){ toast("Copy isn't available here. Open the prompt and select it."); } return true; }
  if(el.hasAttribute("data-wx-refresh")){ if(t) ensureWx(t,true); return true; }
  if(el.hasAttribute("data-alerts")){ toggleAlerts(); return true; }
  if(el.hasAttribute("data-wx-night")){ S.wxNight=!S.wxNight; render(); return true; }
  if(el.dataset.wxDate){ S.wxDate=el.dataset.wxDate; render(); return true; }
  if(el.dataset.wxPick){ S.wxDate=el.dataset.wxPick; const it=TSWX.itinerary(t).find(x=>x.date===S.wxDate); if(it) S.wxPlace=it.key; render(); const h=document.querySelector(".hourly"); if(h) h.scrollIntoView({block:"start",behavior:"smooth"}); return true; }
  if(el.dataset.wxPlaceGo){ S.wxPlace=el.dataset.wxPlaceGo; S.wxDate=null; go("weather"); return true; }
  if(el.dataset.addPlace!==undefined){ addPlace(+el.dataset.addPlace); return true; }
  if(el.dataset.near){ nearby(el.dataset.near); return true; }
  if(el.dataset.removePlace){ removePlace(el.dataset.removePlace); return true; }
  if(el.dataset.removeTrip){ const id=el.dataset.removeTrip;
    if(S.confirm!=="trip:"+id){ S.confirm="trip:"+id; render(); return true; }
    delete S.localTrips[id]; try{ const a=JSON.parse(store.get("tp.local")||"{}"); delete a[id]; store.set("tp.local",JSON.stringify(a)); localStorage.removeItem("ts.wx."+id); }catch(e){}
    S.confirm=null; S.tripId=null; S.screen="home"; render(); writeSwState(); toast("Trip removed from this device"); return true; }
  if(el.hasAttribute("data-live-refresh")){ loadLive(t,true); return true; }
  if(el.hasAttribute("data-roads-all")){ S.roadsAll=!S.roadsAll; render(); return true; }
  if(el.hasAttribute("data-share-link")){ shareLink(); return true; }
  if(el.hasAttribute("data-scroll-plan")){ const p=$("#plan"); if(p) p.scrollIntoView({behavior:"smooth",block:"start"}); return true; }
  if(el.hasAttribute("data-incoming-yes")&&S.incoming&&S.incoming.text){ const txt=S.incoming.text; S.incoming=null; loadTripText(txt); return true; }
  if(el.hasAttribute("data-incoming-no")){ S.incoming=null; render(); return true; }
  if(el.hasAttribute("data-rename-cancel")){ S.renaming=false; render(); return true; }
  if(el.hasAttribute("data-rename")){ S.renaming=true; render(); const i=$("#name-in"); if(i) i.focus(); return true; }
  return false;
}
function onSubmit(f){
  if(cloudSubmit(f)) return;
  if(f.hasAttribute("data-name-form")){ const v=($("#name-in").value||"").trim(); setName(v); S.renaming=false; render(); if(v) toast("Hi "+v+"!"); return; }
  if(f.hasAttribute("data-new-trip")) return createTrip(f);
  if(f.hasAttribute("data-place-search")) return searchPlaces($("#place-q").value);
}
function onChange(el){
  if(cloudChange(el)) return true;
  if(builderInput(el)) return true;
  if(el.id==="wx-place"){ S.wxPlace=el.value; S.wxDate=null; render(); return true; }
  if(el.id==="drone-limit"){ S.droneLimit=+el.value; store.set("ts.drone",String(S.droneLimit)); render(); return true; }
  if(el.id==="food-veg"){ S.foodVeg=el.checked; const y=window.scrollY; render(); window.scrollTo(0,y); return true; }
  return false;
}

/* ---------- share a trip as a link (the trip travels in the link itself, never on a server) ---------- */
async function packTrip(obj){
  const bytes=new TextEncoder().encode(JSON.stringify(obj)); let data=bytes, z="0";
  if(window.CompressionStream){ try{ const st=new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")); data=new Uint8Array(await new Response(st).arrayBuffer()); z="1"; }catch(e){ data=bytes; z="0"; } }
  let bin=""; for(let i=0;i<data.length;i+=0x8000) bin+=String.fromCharCode.apply(null,data.subarray(i,i+0x8000));
  return z+btoa(bin).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
async function unpackTrip(str){
  const z=str[0]; let b=str.slice(1).replace(/-/g,"+").replace(/_/g,"/"); while(b.length%4) b+="=";
  const bin=atob(b), bytes=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
  if(z==="1"){ const st=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")); return await new Response(st).text(); }
  return new TextDecoder().decode(bytes);
}
// A trip story: only the days and the places visited. Stays, bookings, addresses, references,
// costs, expenses, notes and people are never put in the link.
function storyOf(t){
  const days=(t.days||[]).map(d=>{ const seen=new Set(), places=[];
    (d.steps||[]).forEach(st=>{ const p=t.places[st.place]; if(!p||p.waypoint||isStay(t,st.place)||seen.has(st.place)) return; seen.add(st.place);
      places.push({n:String(p.name).slice(0,60),la:Math.round(p.lat*1000)/1000,lo:Math.round(p.lon*1000)/1000}); });
    return {d:d.date,t:String(d.title||"").slice(0,80),c:d.color||"",p:places}; }).filter(d=>d.p.length||d.t);
  const bm=t.basemap&&/^maps\/[\w-]+\.(jpg|png|webp)$/.test(t.basemap.src||"")?t.basemap:null; // only maps that ship with the app
  return {format:"tripster-story/1",title:t.title,start:t.start,end:t.end,region:t.region||"",by:S.userName||"",days,...(bm?{bm}:{})};
}
function randId(n){ const A="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", b=crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x=>A[x%A.length]).join(""); }
function withTimeout(p,ms){ return Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),ms))]); }
// With an account the story is saved online and the link is just its id (#s=...). Without one, the story
// travels inside the link itself, which is longer.
async function storyLink(t){
  const base=location.origin+location.pathname, st=storyOf(t);
  if(CLOUD.ready&&CLOUD.user&&verified()&&navigator.onLine){
    const fs=CLOUD.fs, ids=loadJSON("ts.storyIds")||{};
    const write=id=>withTimeout(fs.setDoc(fs.doc(CLOUD.db,"stories",id),{uid:CLOUD.user.uid,story:cleanForCloud(st),at:fs.serverTimestamp()}),8000);
    for(const id of [ids[t.id],randId(10)].filter(Boolean)){
      try{ await write(id); ids[t.id]=id; saveJSON("ts.storyIds",ids); return base+"#s="+id; }catch(e){}
    }
  }
  return base+"#story="+(await packTrip(st));
}
async function shareLink(){
  const t=trip(); if(!t) return;
  toast("Making the link…"); const url=await storyLink(t);
  const text=`${t.title}: where we went, day by day.`;
  const touch=matchMedia("(pointer:coarse)").matches;
  if(touch&&navigator.share){ try{ await navigator.share({title:t.title,text,url}); return; }catch(e){ if(e&&e.name==="AbortError") return; } }
  try{ await navigator.clipboard.writeText(url); toast("Trip story link copied. Paste it into a message."); }
  catch(e){ toast("Couldn't copy the link here."); }
}
function storyAsTrip(st){ // turn a story into the shape the map drawing expects
  const places={}, days=[]; let last=null;
  st.days.forEach((d,i)=>{ const keys=d.p.map((p,j)=>{ const k="S"+i+"_"+j; places[k]={name:p.n,lat:p.la,lon:p.lo}; return k; });
    days.push({date:d.d,title:d.t,color:d.c||"#0B5F73",route:last&&keys.length?[last,...keys]:keys,steps:keys.map(k=>({place:k,title:places[k].name}))});
    if(keys.length) last=keys[keys.length-1]; });
  const bm=st.bm&&/^maps\/[\w-]+\.(jpg|png|webp)$/.test(st.bm.src||"")&&st.bm.bounds?st.bm:null;
  return {id:"story",title:st.title,start:st.start,end:st.end,places,days,stays:[],bookings:[],transport:[],...(bm?{basemap:bm}:{})};
}
function validStory(o){ return o&&o.format==="tripster-story/1"&&typeof o.title==="string"&&Array.isArray(o.days)&&o.days.every(d=>Array.isArray(d.p)&&d.p.every(p=>isFinite(p.la)&&isFinite(p.lo))); }
function stories(){ return loadJSON("ts.stories")||[]; }
function viewStory(){
  const st=S.story; if(!st) return S.storyErr? `<div class="empty">This trip story isn't available. It may have been removed, or the link was cut short when it was copied.</div>` : `<div class="empty">Opening the trip story…</div>`;
  const kept=stories().some(x=>x.title===st.title&&x.start===st.start);
  const T=storyAsTrip(st); const n=st.days.reduce((a,d)=>a+d.p.length,0);
  return `<div class="card"><div class="eyebrow">Trip story${st.by?` from ${esc(st.by)}`:""}</div><h2 style="margin:4px 0">${esc(st.title)}</h2>
     <p class="small mono muted" style="margin:0">${esc(fmtDay(st.start,true))} – ${esc(fmtDay(st.end,true))} ${pd(st.end)?pd(st.end).y:""}${st.region?" · "+esc(st.region):""} · ${st.days.length} days · ${n} places</p></div>
   ${n>1?`<div class="mapbox static" style="margin-top:14px">${mapSVG(T,null,700)}</div>`:""}
   <div class="section-head"><h2>Day by day</h2></div>
   <div class="grid cols-2">${st.days.map(d=>`<div class="card" style="border-top:5px solid ${esc(d.c||"var(--accent)")}"><div class="eyebrow">${esc(fmtDay(d.d,true))}</div><h3 style="margin:2px 0 8px">${esc(d.t)}</h3>
     ${d.p.length?`<div class="chips">${d.p.map(p=>`<a class="chip" href="https://www.google.com/maps/search/?api=1&query=${p.la}%2C${p.lo}" target="_blank" rel="noopener">${esc(p.n)}</a>`).join("")}</div>`:`<p class="small muted" style="margin:0">A free day.</p>`}</div>`).join("")}</div>
   <div class="row" style="margin-top:14px">${kept?`<button class="btn" data-story-forget>Remove from my stories</button>`:`<button class="btn primary" data-story-keep>Keep in my trip stories</button>`}</div>
   <p class="small muted">A trip story shows only the days and places. Bookings, stays, costs and people aren't included.</p>`;
}
async function readIncoming(){
  const sid=(location.hash||"").match(/^#s=([A-Za-z0-9]{6,24})$/);
  if(sid){ try{ history.replaceState(null,"",location.pathname+location.search); }catch(e){}
    S.story=null; S.storyErr=false; S.screen="story"; render(); window.scrollTo({top:0});
    try{ for(let i=0;i<80&&!fbConfig();i++) await new Promise(r=>setTimeout(r,100));
      if(!fbConfig()) throw 0; initCloud(); for(let i=0;i<120&&!CLOUD.ready;i++) await new Promise(r=>setTimeout(r,100));
      const fs=CLOUD.fs, snap=await withTimeout(fs.getDoc(fs.doc(CLOUD.db,"stories",sid[1])),15000);
      const o=snap.exists()&&snap.data().story; if(!validStory(o)) throw 0; S.story=o; }
    catch(e){ S.storyErr=true; }
    render(); return; }
  const sm=(location.hash||"").match(/^#story=([A-Za-z0-9_-]+)/);
  if(sm){ try{ history.replaceState(null,"",location.pathname+location.search); }catch(e){}
    try{ const o=JSON.parse(await unpackTrip(sm[1])); if(!validStory(o)) throw 0; S.story=o; S.screen="story"; }catch(e){ S.incoming={error:true}; S.screen="home"; }
    render(); window.scrollTo({top:0}); return; }
  const m=(location.hash||"").match(/^#trip=([A-Za-z0-9_-]+)/); if(!m) return;
  try{ history.replaceState(null,"",location.pathname+location.search); }catch(e){}
  try{ const text=await unpackTrip(m[1]); const obj=JSON.parse(text); if(validate(obj)) throw 0; S.incoming={text,obj}; }
  catch(e){ S.incoming={error:true}; }
  S.screen="home"; render(); window.scrollTo({top:0});
}
function incomingCard(){
  const I=S.incoming; if(!I) return "";
  if(I.error) return `<div class="card alertbox" style="margin:4px 0 14px"><strong>That trip link didn't open.</strong> It may have been cut off when it was sent. Ask for the trip file instead. <button class="linkbtn" data-incoming-no>Dismiss</button></div>`;
  const o=I.obj, have=allTrips()[o.id];
  return `<div class="card alertbox ok" style="margin:4px 0 14px"><div class="eyebrow">Shared with you</div><h2 style="margin:4px 0">${esc(o.title)}</h2>
    <p class="small mono muted" style="margin:0 0 10px">${esc(fmtDay(o.start,true))} – ${esc(fmtDay(o.end,true))} · ${esc((o.travellers||[]).join(", "))}</p>
    <div class="row"><button class="btn primary" data-incoming-yes>${have?"Update my copy":"Add to Tripster"}</button><button class="btn" data-incoming-no>Not now</button></div></div>`;
}

/* ---------- live conditions: official warnings, Safe Travel, roads, northern lights ---------- */
// Sources that allow apps to read them directly: Safe Travel (Iceland), NOAA space weather.
// Official warnings (MeteoAlarm) and Icelandic road conditions need the small free relay (see README).
const MA_COUNTRIES=["austria","belgium","bosnia-herzegovina","bulgaria","croatia","cyprus","czechia","denmark","estonia","finland","france","germany","greece","hungary","iceland","ireland","israel","italy","latvia","lithuania","luxembourg","malta","moldova","montenegro","netherlands","north-macedonia","norway","poland","portugal","romania","serbia","slovakia","slovenia","spain","sweden","switzerland","ukraine","united-kingdom"];
const LIVE_TTL=15*60e3;
function relayURL(){ return ((S.cfg&&S.cfg.relay)||"").trim().replace(/\/+$/,""); }
function inIceland(t){ return /iceland|ísland/i.test(t.region||"") || Object.values(t.places||{}).some(p=>p&&!p.waypoint&&p.lat>63.2&&p.lat<66.7&&p.lon>-24.6&&p.lon<-13.4); }
function maCountry(t){ if(inIceland(t)) return "iceland"; const c=slug(t.region||"").replace(/^the-/,"").replace(/^uk$/,"united-kingdom").replace(/^czech-republic$/,"czechia"); return MA_COUNTRIES.includes(c)? c : null; }
function auroraZone(t){ return Object.values(t.places||{}).some(p=>p&&p.lat>=55); }
function liveOn(t){ return !!(maCountry(t)||inIceland(t)||auroraZone(t)); }
function stripHTML(h){ const d=document.createElement("div"); d.innerHTML=h||""; return (d.textContent||"").replace(/\s+\n/g,"\n").trim(); }
function inPoly(lat,lon,poly){ let inside=false; for(let i=0,j=poly.length-1;i<poly.length;j=i++){ const [yi,xi]=poly[i],[yj,xj]=poly[j]; if(((yi>lat)!==(yj>lat)) && (lon < (xj-xi)*(lat-yi)/((yj-yi)||1e-9)+xi)) inside=!inside; } return inside; }
function tripPlaces(t){ return Object.values(t.places||{}).filter(p=>p&&!p.waypoint); }

async function getJSON(u){ const r=await fetch(u,{cache:"no-store"}); if(!r.ok) throw new Error("HTTP "+r.status); return r.json(); }
async function fetchSafeTravel(){
  const d=await getJSON("https://safetravel.is/wp-json/wp/v2/alert?per_page=20&_fields=id,date,modified,title,content,link,acf");
  return d.map(a=>({id:a.id,title:stripHTML(a.title&&a.title.rendered),text:stripHTML(a.content&&a.content.rendered),date:a.modified||a.date,level:(a.acf&&a.acf["alert-label"])||"",link:a.link}));
}
async function fetchKp(){
  const d=await getJSON("https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json");
  return (Array.isArray(d)?d:[]).filter(x=>x&&x.time_tag).map(x=>({t:x.time_tag,kp:+x.kp,obs:x.observed}));
}
async function fetchWarnings(country){
  const d=await getJSON(relayURL()+"/?src=warnings&country="+encodeURIComponent(country)); const now=Date.now(), out=[];
  (d.warnings||[]).forEach(w=>{ const a=w.alert||{}; if(a.msgType==="Cancel") return;
    const info=(a.info||[]).find(i=>/^en/i.test(i.language||""))||(a.info||[])[0]; if(!info) return;
    if(info.expires && new Date(info.expires).getTime()<now) return;
    const lvl=((info.parameter||[]).find(p=>p.valueName==="awareness_level")||{}).value||"";
    const polys=[]; (info.area||[]).forEach(ar=>(ar.polygon||[]).forEach(pg=>polys.push(pg.trim().split(/\s+/).map(pt=>pt.split(",").map(Number)))));
    out.push({id:a.identifier,event:info.event||"Warning",headline:info.headline||"",text:info.description||"",severity:info.severity||"",color:(lvl.split(";")[1]||"").trim(),
      onset:info.onset||info.effective,expires:info.expires,areas:(info.area||[]).map(x=>x.areaDesc),polys,web:info.web||""}); });
  return out.sort((x,y)=>(x.onset||"").localeCompare(y.onset||""));
}
async function fetchRoads(){
  const d=await getJSON(relayURL()+"/?src=roads-is");
  return d.map(x=>({name:x.FulltNafnButs||x.StuttNafnButs,state:x.AstandYfirbord,desc:[x.AstandLysingEn,x.FrkvLysingEn,x.AsthungiLysingEn].filter(Boolean).join(" · "),at:x.DagsSkrad}));
}
async function loadLive(t, force){
  if(!t||!liveOn(t)) return; S.live=S.live||{}; S.liveBusy=S.liveBusy||{};
  const cur=S.live[t.id]||loadJSON("ts.live."+t.id)||{}; S.live[t.id]=cur;
  if(!navigator.onLine||S.liveBusy[t.id]) return;
  if(!force && cur.at && Date.now()-new Date(cur.at)<LIVE_TTL) return;
  S.liveBusy[t.id]=true; if(S.tab==="weather"||S.tab==="overview") render();
  const jobs=[], country=maCountry(t), relay=relayURL();
  const run=(key,fn)=>jobs.push(fn().then(items=>{ cur[key]={items,at:new Date().toISOString()}; }).catch(e=>{ cur[key]=Object.assign({},cur[key],{error:true}); }));
  if(inIceland(t)) run("safetravel",fetchSafeTravel);
  if(auroraZone(t)) run("kp",fetchKp);
  if(country&&relay) run("warnings",()=>fetchWarnings(country));
  if(inIceland(t)&&relay) run("roads",fetchRoads);
  await Promise.all(jobs); cur.at=new Date().toISOString();
  saveJSON("ts.live."+t.id,cur); S.liveBusy[t.id]=false;
  notifyLive(t,cur);
  if(S.tripId===t.id||S.screen==="home") render();
}
function warningsForTrip(t,L){
  const W=(L&&L.warnings&&L.warnings.items)||[]; const ps=tripPlaces(t);
  return W.map(w=>{ const hit=ps.filter(p=>w.polys.some(pg=>inPoly(p.lat,p.lon,pg))).map(p=>p.name);
    const during=!(w.expires&&w.expires.slice(0,10)<t.start)&&!(w.onset&&w.onset.slice(0,10)>t.end);
    return Object.assign({},w,{hit,during}); });
}
function roadTokens(t){
  const stop=new Set(["airport","centre","center","lagoon","beach","viewpoint","glacier","guesthouse","hotel","check","road","trip","diamond","cave","bridge","between","continents","home","ice","the","and","area"]);
  const set=new Set(); const add=s=>String(s||"").split(/[\s,()\/\-–]+/).forEach(w=>{ w=w.trim(); if(w.length>=5&&!stop.has(w.toLowerCase())&&!/\d/.test(w)) set.add(w.toLowerCase()); });
  tripPlaces(t).forEach(p=>{ add(p.name); add(p.area); }); (t.stays||[]).forEach(s=>add(s.address)); return [...set];
}
function roadsForTrip(t,L){
  const R=(L&&L.roads&&L.roads.items)||[]; const toks=roadTokens(t);
  const mine=R.filter(r=>{ if(r.state==="FAERT_FJALLABILUM"||r.state==="EKKI_I_THJONUSTU") return false; // highland and unserviced roads: not for normal cars in winter
    const words=(r.name||"").toLowerCase().split(/[^a-záðéíóúýþæö]+/i).filter(Boolean); return toks.some(k=>words.some(w=>w===k||w.startsWith(k))); });
  const rank=s=>s==="LOKAD"||/^OFAERT/.test(s)?0: s==="GREIDFAERT"?3: s==="OTHEKKT"||s==="EKKI_I_THJONUSTU"?2:1;
  mine.sort((a,b)=>rank(a.state)-rank(b.state)||a.name.localeCompare(b.name));
  const closedElsewhere=R.filter(r=>!mine.includes(r)&&rank(r.state)===0);
  return {mine,closedElsewhere,rank};
}
function auroraNights(t,L){
  const W=S.wx[t.id]; const kp=(L&&L.kp&&L.kp.items)||[]; const out=[];
  (t.days||[]).forEach(d=>{
    const stay=(t.stays||[]).find(s=>s.id===d.stay); const key=(stay&&stay.place)||[...d.steps].reverse().map(s=>s.place).find(k=>t.places[k]&&!t.places[k].waypoint);
    const p=key&&t.places[key]; if(!p||p.lat<55) return;
    const px=W&&W.places[key]; let cc=null;
    if(px&&px.h.cc&&px.h.cc.length){ const vals=[]; [21,22,23].forEach(h=>{ const i=TSWX.hourIndex(px,d.date,h+":00"); if(i>=0&&px.h.cc[i]!=null) vals.push(px.h.cc[i]); });
      const nx=addDays(d.date,1); [0,1,2].forEach(h=>{ const i=TSWX.hourIndex(px,nx,"0"+h+":00"); if(i>=0&&px.h.cc[i]!=null) vals.push(px.h.cc[i]); }); if(vals.length) cc=Math.round(vals.reduce((a,b)=>a+b,0)/vals.length); }
    const from=new Date(d.date+"T18:00:00Z").getTime(), to=from+9*36e5;
    const ks=kp.filter(k=>{ const tt=new Date(k.t+"Z").getTime(); return tt>=from&&tt<to; }).map(k=>k.kp); const k=ks.length?Math.max(...ks):null;
    let verdict, cls;
    if(cc==null&&k==null){ verdict="Forecast not out yet"; cls="d1"; }
    else if(cc!=null&&cc>75){ verdict="Too cloudy, unlikely"; cls="d2"; }
    else if(k!=null&&k<2){ verdict=cc!=null&&cc<=40?"Clear skies but quiet aurora":"Quiet aurora"; cls="d1"; }
    else if(k!=null&&cc!=null&&cc<=35){ verdict=k>=4?"Excellent chance":"Good chance"; cls="d0"; }
    else if(k!=null){ verdict=cc==null?"Active aurora, cloud unknown":"Possible through gaps"; cls="d1"; }
    else { verdict=cc<=35?"Clear skies, activity not forecast yet":"Partly cloudy, activity not forecast yet"; cls=cc<=35?"d0":"d1"; }
    out.push({date:d.date,place:p.name,cc,kp:k,verdict,cls});
  });
  return out;
}
async function notifyLive(t,L){
  if(!S.alertsOn||!("Notification" in window)||Notification.permission!=="granted") return;
  const sent=new Set(loadJSON("ts.notified")||[]); const lines=[];
  warningsForTrip(t,L).filter(w=>w.hit.length&&w.during).forEach(w=>{ const id="ma|"+w.id; if(!sent.has(id)){ sent.add(id); lines.push(`${w.event} (${w.color||w.severity}): ${w.hit.slice(0,3).join(", ")}`); } });
  ((L.safetravel&&L.safetravel.items)||[]).forEach(a=>{ const id="st|"+a.id+"|"+a.date; if(!sent.has(id)&&Date.now()-new Date(a.date)<3*864e5){ sent.add(id); lines.push("Safe Travel: "+a.title); } });
  if(!lines.length) return; saveJSON("ts.notified",[...sent].slice(-400));
  const reg=await swReg(); const title="Tripster: alerts for "+t.title, body=lines.slice(0,4).join("\n");
  try{ if(reg&&reg.showNotification) await reg.showNotification(title,{body,tag:"live-"+t.id,icon:"icons/icon-192.png"}); else new Notification(title,{body}); }catch(e){}
}
function srcLink(label,url){ return `<a class="small" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ${ICON.ext}</a>`; }
function fmtDT(iso){ if(!iso) return ""; const d=new Date(iso); if(isNaN(d)) return ""; return DOW[d.getDay()]+" "+d.getDate()+" "+MON[d.getMonth()]+", "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"); }
const WCOL={yellow:"#E0A100",orange:"#E8710A",red:"#C62828"};
function liveSection(t){
  if(!liveOn(t)) return "";
  const L=(S.live&&S.live[t.id])||loadJSON("ts.live."+t.id)||{}; if(!S.live) S.live={}; S.live[t.id]=L;
  if(!L.at&&navigator.onLine&&!(S.liveBusy&&S.liveBusy[t.id])) setTimeout(()=>loadLive(t,true),0);
  const relay=relayURL(), country=maCountry(t), ice=inIceland(t), cards=[];
  if(country){
    let body;
    if(!relay) body=`<p class="small" style="margin:0">To show official warnings here, set up the free Tripster data relay (docs/data-relay.md in the Tripster project). Until then, tap the source below.</p>`;
    else if(!L.warnings) body=`<p class="small muted">Loading…</p>`;
    else { const ws=warningsForTrip(t,L); const show=ws.filter(w=>w.hit.length).concat(ws.filter(w=>!w.hit.length)); const before=todayISO()<t.start;
      body = !ws.length? `<p style="margin:0"><strong>No official warnings in force.</strong></p>` :
        `${before?`<p class="small muted" style="margin:0 0 6px">In force now, before your trip. Warnings during your trip show here as they're issued, usually 1 to 3 days ahead.</p>`:""}<ul class="alist">${show.slice(0,before?3:6).map(w=>`<li><span class="lvl" style="background:${WCOL[w.color]||"var(--todo-soft)"};color:${w.color==="yellow"?"#13212B":"#fff"}">${esc(w.color||w.severity||"Warning")}</span><span><strong>${esc(w.event.replace(/^Weather Warning:\s*/,""))}</strong>: ${esc(w.areas.join(", "))}<br><span class="small mono">${esc(fmtDT(w.onset))} to ${esc(fmtDT(w.expires))}</span>${w.hit.length?`<br><span class="small" style="${w.during?"color:var(--bad);font-weight:700":"color:var(--muted)"}">${w.during?"Covers":"Area includes"} ${esc(w.hit.slice(0,4).join(", "))}${w.hit.length>4?` and ${w.hit.length-4} more of your places`:""}</span>`:""}<details><summary class="small" style="cursor:pointer">Details</summary><p class="small" style="margin:4px 0 0">${esc(w.headline)}. ${esc(w.text)}</p></details></span></li>`).join("")}</ul>${show.length>(before?3:6)?`<p class="small muted">${show.length-(before?3:6)} more warnings in force.</p>`:""}`;
      body += L.warnings.error?`<p class="small" style="color:var(--bad)">Couldn't refresh; showing the last saved list.</p>`:""; }
    cards.push(`<div class="card"><div class="spread"><h3>Official weather warnings</h3>${L.warnings&&L.warnings.at?`<span class="small muted">${esc(ago(L.warnings.at))}</span>`:""}</div>${body}<div class="row" style="margin-top:8px">${srcLink(ice?"Source: Icelandic Met Office via MeteoAlarm":"Source: MeteoAlarm", ice?"https://en.vedur.is/alerts":"https://meteoalarm.org")}</div></div>`);
  }
  if(ice){
    const st=L.safetravel; const items=(st&&st.items)||[];
    cards.push(`<div class="card"><div class="spread"><h3>Safe Travel alerts</h3>${st&&st.at?`<span class="small muted">${esc(ago(st.at))}</span>`:""}</div>
      ${!st?`<p class="small muted">Loading…</p>`:!items.length?`<p style="margin:0"><strong>No active alerts.</strong></p>`:`<ul class="alist">${items.map(a=>`<li><span class="lvl ${a.level==="red"?"severe":""}">${a.level==="red"?"Alert":"Notice"}</span><span><strong>${esc(a.title)}</strong><br><span class="small">${esc(a.text.length>320?a.text.slice(0,320)+"…":a.text)}</span><br><span class="small muted">Updated ${esc(fmtDT(a.date))}</span></span></li>`).join("")}</ul>`}
      ${st&&st.error?`<p class="small" style="color:var(--bad)">Couldn't refresh; showing the last saved alerts.</p>`:""}
      <div class="row" style="margin-top:8px">${srcLink("Source: Safetravel.is (ICE-SAR)","https://safetravel.is")}</div></div>`);
    let rb;
    if(!relay) rb=`<p class="small" style="margin:0">To show road conditions here, set up the free Tripster data relay (docs/data-relay.md in the Tripster project). Until then, tap the source below for the live road map.</p>`;
    else if(!L.roads) rb=`<p class="small muted">Loading…</p>`;
    else { const {mine,closedElsewhere,rank}=roadsForTrip(t,L); const bad=mine.filter(r=>rank(r.state)<3);
      rb=`<p style="margin:0 0 6px"><strong>${!mine.length?"No road sections matched your places.":bad.length?`${bad.length} of ${mine.length} sections near your places need care`:`All ${mine.length} sections near your places are easily passable`}</strong></p>
        <ul class="wxrows">${mine.slice(0,S.roadsAll?999:8).map(r=>`<li style="grid-template-columns:auto minmax(0,1fr)"><span class="dpill d${rank(r.state)===0?2:rank(r.state)===3?0:1}">${esc(rank(r.state)===0?"Closed":rank(r.state)===3?"OK":"Care")}</span><span>${esc(r.name)}<small>${esc(r.desc)}</small></span></li>`).join("")}</ul>
        ${mine.length>8?`<button class="linkbtn small" data-roads-all>${S.roadsAll?"Show fewer":"Show all "+mine.length}</button>`:""}
        ${closedElsewhere.length?`<details style="margin-top:6px"><summary class="small" style="cursor:pointer;font-weight:700">${closedElsewhere.length} closed or impassable elsewhere in Iceland</summary><ul class="small" style="padding-left:18px">${closedElsewhere.map(r=>`<li>${esc(r.name)}: ${esc(r.desc)}</li>`).join("")}</ul></details>`:""}
        ${L.roads.error?`<p class="small" style="color:var(--bad)">Couldn't refresh; showing the last saved conditions.</p>`:""}`; }
    cards.push(`<div class="card"><div class="spread"><h3>Roads near your places</h3>${L.roads&&L.roads.at?`<span class="small muted">${esc(ago(L.roads.at))}</span>`:""}</div>${rb}<div class="row" style="margin-top:8px">${srcLink("Source: Icelandic Road Administration","https://umferdin.is/en")}</div></div>`);
  }
  if(auroraZone(t)){
    const nights=auroraNights(t,L);
    cards.push(`<div class="card"><div class="spread"><h3>Northern lights</h3>${L.kp&&L.kp.at?`<span class="small muted">${esc(ago(L.kp.at))}</span>`:""}</div>
      ${nights.length?`<ul class="wxrows">${nights.map(n=>`<li style="display:block"><div class="spread" style="align-items:center"><span><span class="mono small">${esc(fmtDay(n.date,true))}</span> · ${esc(n.place)}</span><span class="dpill ${n.cls}">${esc(n.verdict)}</span></div><small>${n.kp!=null?`Aurora activity Kp ${n.kp.toFixed(1)}`:"Activity forecast opens 3 days before"}${n.cc!=null?` · cloud ${n.cc}% at night`:" · cloud forecast opens 16 days before"}</small></li>`).join("")}</ul>`:`<p class="small muted">No nights far enough north.</p>`}
      <p class="small muted" style="margin-bottom:0">Best 22:00–02:00 away from town lights. Aurora activity is forecast 3 days ahead; cloud 16 days ahead.</p>
      <div class="row" style="margin-top:8px">${srcLink("Activity: NOAA Space Weather","https://www.swpc.noaa.gov/products/aurora-30-minute-forecast")}${ice?srcLink("Cloud map: Icelandic Met Office","https://en.vedur.is/weather/forecasts/aurora/"):""}</div></div>`);
  }
  return `<div class="section-head" style="margin-top:0"><h2>Live conditions</h2><span class="row small muted">${L.at?"Checked "+esc(ago(L.at)):""}<button class="btn" data-live-refresh ${S.liveBusy&&S.liveBusy[t.id]||!navigator.onLine?"disabled":""}>${S.liveBusy&&S.liveBusy[t.id]?"Checking…":"Check now"}</button></span></div>
    <div class="grid cols-2" style="margin-bottom:18px">${cards.join("")}</div>`;
}
function liveSummary(t){
  if(!liveOn(t)) return "";
  const L=(S.live&&S.live[t.id])||loadJSON("ts.live."+t.id); if(!L||!L.at) return "";
  const bits=[];
  if(L.warnings&&L.warnings.items){ const ws=warningsForTrip(t,L).filter(w=>w.hit.length&&w.during); bits.push(ws.length?`<strong style="color:var(--bad)">${ws.length} official warning${ws.length>1?"s":""}</strong> cover your places`:"No official warnings for your places"); }
  if(L.safetravel&&L.safetravel.items){ const n=L.safetravel.items.filter(a=>a.level==="red").length; bits.push(n?`<strong>${n} Safe Travel alert${n>1?"s":""}</strong>`:"No Safe Travel alerts"); }
  if(L.roads&&L.roads.items){ const r=roadsForTrip(t,L); const bad=r.mine.filter(x=>r.rank(x.state)<3).length; bits.push(bad?`<strong>${bad} road section${bad>1?"s":""}</strong> near you need care`:"Roads near you: easily passable"); }
  const tonight=auroraNights(t,L).find(n=>n.date===todayISO()); if(tonight) bits.push("Aurora tonight: "+esc(tonight.verdict.toLowerCase()));
  if(!bits.length) return "";
  return `<div class="card" style="margin-bottom:14px"><div class="spread"><h3>Live conditions</h3><button class="btn" data-go="weather">Details</button></div><p class="small" style="margin:6px 0 0">${bits.join(" · ")}</p></div>`;
}










/* ---------- discover: highlights, off-beat places, road trips, getting around ----------
   Sources (all free, readable straight from the browser):
   - Wikivoyage (traveller-written guide): curated destinations, "Get around", itineraries
   - Wikidata (structured facts behind Wikipedia): sights by type, photos, and how widely each is covered online
   Tripadvisor has no open feed, so it stays as a link on every place. */
const WV="https://en.wikivoyage.org/w/api.php", WD="https://query.wikidata.org/sparql", WDAPI="https://www.wikidata.org/w/api.php";
const APP_VERSION="2.26.0"; // keep in step with VERSION in sw.js
let COUNTRIES=null, ITINS=null;
async function countries(){ if(COUNTRIES) return COUNTRIES; try{ COUNTRIES=await (await fetch("data/countries.json")).json(); }catch(e){ COUNTRIES=[]; } return COUNTRIES; }
function countryByName(name){ const n=String(name||"").trim().toLowerCase(); return (COUNTRIES||[]).find(c=>c.name.toLowerCase()===n||c.wv.toLowerCase()===n)||null; }
async function wvGet(params){ const u=WV+"?"+new URLSearchParams(Object.assign({format:"json",formatversion:"2",origin:"*"},params));
  // Wikivoyage asks busy clients to slow down; wait and try again a couple of times
  for(let i=0;;i++){ try{ const r=await fetch(u); if(r.ok){ const j=await r.json(); if(!j.error||j.error.code!=="ratelimited") return j; } else if(r.status!==429&&r.status<500) throw new Error("Wikivoyage "+r.status); }catch(e){ if(i>=2) throw e; }
    if(i>=2) throw new Error("Wikivoyage is busy"); await new Promise(res=>setTimeout(res,1500*(i+1))); } }
function discCache(k,v){ const key="ts.disc."+k; if(v===undefined){ const x=loadJSON(key); return x&&Date.now()-x.at<7*864e5? x.v : null; } saveJSON(key,{at:Date.now(),v}); return v; }

// Wikitext helpers
function wtClean(s){ return String(s||"").replace(/\{\{\s*UNESCO\s*\}\}/gi,"UNESCO World Heritage Site").replace(/\[\[([^|\]#]*)#[^|\]]*\]\]/g,"$1").replace(/\{\{[^{}]*\}\}/g,"").replace(/\[\[(?:File|Image):[^\]]*\]\]/gi,"").replace(/\[\[([^|\]]*\|)?([^\]]*)\]\]/g,"$2").replace(/\[https?:\/\/\S+ ([^\]]*)\]/g,"$1").replace(/'{2,}/g,"").replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim(); }
function wtParams(tpl){ // split {{name|a=b|...}} at top-level pipes, respecting [[links]] and {{nested}}
  const body=tpl.replace(/^\{\{/,"").replace(/\}\}$/,""); const parts=[]; let depth=0, cur="";
  for(let i=0;i<body.length;i++){ const two=body.substr(i,2);
    if(two==="[["||two==="{{"){ depth++; cur+=two; i++; continue; } if((two==="]]"||two==="}}")&&depth>0){ depth--; cur+=two; i++; continue; }
    if(body[i]==="|"&&depth===0){ parts.push(cur); cur=""; continue; } cur+=body[i]; }
  parts.push(cur); const out={}; parts.slice(1).forEach(p=>{ const k=p.indexOf("="); if(k>0) out[p.slice(0,k).trim().toLowerCase()]=p.slice(k+1).trim(); }); return out;
}
function wtParam(tpl,name){ return wtParams(tpl)[name]||""; }
function wtSections(wikitext){ // split into {title, level, body}
  const out=[]; const re=/^(={2,4})\s*([^=]+?)\s*\1\s*$/gm; let m, last=null;
  while((m=re.exec(wikitext))){ if(last) last.body=wikitext.slice(last.end,m.index); last={title:m[2].trim(),level:m[1].length,end:re.lastIndex}; out.push(last); }
  if(last) last.body=wikitext.slice(last.end); return out;
}
function wtDestinations(body){ // list items: {{marker|name=[[X]]|lat|long|wikidata}} — description, or * [[X]] — description
  const out=[];
  body.split("\n").filter(l=>/^\s*[*#]/.test(l)).forEach(line=>{
    let name="", lat=null, lon=null, qid="", rest=line;
    const mk=line.match(/\{\{\s*(marker|listing|see|do|city|go)\b[^}]*\}\}/i);
    if(mk){ const tpl=mk[0]; name=wtParam(tpl,"name"); const la=parseFloat(wtParam(tpl,"lat")), lo=parseFloat(wtParam(tpl,"long")); if(isFinite(la)&&isFinite(lo)){ lat=la; lon=lo; } qid=wtParam(tpl,"wikidata"); rest=line.slice(line.indexOf(tpl)+tpl.length); }
    if(!name){ const ln=line.match(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/); if(ln){ name=ln[2]||ln[1]; rest=line.slice(line.indexOf(ln[0])+ln[0].length); } }
    const link=(name.match(/\[\[([^|\]]+)/)||[])[1]||wtClean(name);
    name=wtClean(name); if(!name||name.length>60) return;
    const desc=wtClean(rest.replace(/^[\s:–—-]+/,"")).replace(/^[–—-]\s*/,"");
    out.push({name,link,lat,lon,qid,desc:desc.replace(/[\s,;:–—-]+$/,"").slice(0,220)});
  });
  return out;
}
async function countryGuide(c){
  const hit=discCache("guide2."+c.q); if(hit) return hit;
  const d=await wvGet({action:"parse",page:c.wv,prop:"sections|wikitext",redirects:"1"});
  const wt=(d.parse&&d.parse.wikitext)||""; const secs=wtSections(wt);
  const pick=re=>secs.filter(s=>s.level===2&&re.test(s.title)).flatMap(s=>wtDestinations(s.body));
  const cities=pick(/^cities/i), others=pick(/^other destinations/i);
  const lead=wtClean((wt.split(/\n==/)[0]||"").replace(/\{\{[^{}]*\{\{[^{}]*\}\}[^{}]*\}\}/g,"")).split(/(?<=[.!?])\s+/).slice(0,3).join(" ");
  // coordinates for destinations that lack them
  const need=[...cities,...others].filter(x=>x.lat==null&&x.link).map(x=>x.link);
  if(need.length){ try{ const q=await wvGet({action:"query",prop:"coordinates",titles:need.slice(0,50).join("|"),redirects:"1"});
      const map={}; (q.query.pages||[]).forEach(p=>{ if(p.coordinates) map[p.title]=p.coordinates[0]; }); (q.query.redirects||[]).forEach(r=>{ if(map[r.to]) map[r.from]=map[r.to]; });
      [...cities,...others].forEach(x=>{ const co=map[x.link]; if(x.lat==null&&co){ x.lat=co.lat; x.lon=co.lon; } }); }catch(e){} }
  // "Get around" as clean HTML
  const sec=(d.parse.sections||[]).find(s=>/^get around$/i.test(s.line)); let getAround="";
  if(sec){ try{ const h=await wvGet({action:"parse",page:c.wv,section:sec.index,prop:"text",disableeditsection:"1",redirects:"1"}); getAround=safeHTML(h.parse.text); }catch(e){} }
  const g={lead,cities,others,getAround,page:c.wv};
  return (cities.length||others.length||getAround)? discCache("guide2."+c.q,g) : g;
}
function safeHTML(html){ // keep headings, paragraphs and lists as plain text structure
  const doc=new DOMParser().parseFromString(html,"text/html");
  doc.querySelectorAll("style,script,table,.mw-editsection,.noprint,sup.reference,.mw-kartographer-maplink,.listing-metadata,.vcard .listing-coordinates,figure,.thumb,img").forEach(n=>n.remove());
  const out=document.createElement("div");
  const walk=(node,dest)=>{ node.childNodes.forEach(ch=>{
    if(ch.nodeType===3){ dest.appendChild(document.createTextNode(ch.textContent)); return; }
    if(ch.nodeType!==1) return; const tag=ch.tagName.toLowerCase();
    const keep={h2:"h4",h3:"h4",h4:"h5",h5:"h5",p:"p",ul:"ul",ol:"ol",li:"li",b:"strong",strong:"strong",i:"em",em:"em",dl:"div",dd:"p",dt:"strong"}[tag];
    if(keep){ const el=document.createElement(keep); walk(ch,el); if(el.textContent.trim()) dest.appendChild(el); } else walk(ch,dest);
  }); };
  walk(doc.body,out); return out.innerHTML;
}

// Wikidata sights. Each type is its own small query so big countries stay fast.
const SIGHT_TYPES=[["Q9259","World Heritage Site","heritage"],["Q34038","waterfall","nature"],["Q35666","glacier","nature"],["Q8072","volcano","nature"],["Q150784","canyon","nature"],["Q35509","cave","nature"],["Q177380","hot spring","nature"],["Q40080","beach","nature"],["Q46169","national park","nature"],["Q23413","castle","heritage"],["Q16560","palace","heritage"],["Q839954","archaeological site","heritage"],["Q6017969","viewpoint","nature"],["Q45776","fjord","nature"],["Q39715","lighthouse","heritage"],["Q23397","lake","nature"],["Q2977","cathedral","heritage"],
  ["Q33506","museum","culture"],["Q207694","art museum","culture"],["Q32815","mosque","culture"],["Q44539","temple","culture"],["Q16970","church","culture"],["Q570116","tourist attraction","culture"],
  ["Q11303","skyscraper","modern"],["Q12518","tower","modern"],["Q1440300","observation tower","modern"],["Q11315","shopping mall","modern"],["Q203763","artificial island","modern"],["Q2416723","theme park","modern"],["Q194195","amusement park","modern"],
  ["Q1785071","fort","heritage"],["Q57821","fortification","heritage"],["Q162875","mausoleum","heritage"],["Q44613","monastery","heritage"],["Q4989906","monument","heritage"],["Q2065736","cultural landscape","heritage"],
  ["Q8514","desert","nature"],["Q43742","oasis","nature"],["Q187971","wadi","nature"],["Q23442","island","nature"],["Q22698","park","nature"],["Q167346","botanical garden","nature"],["Q8502","mountain","nature"]];
async function sparql(q){ const r=await fetch(WD+"?format=json&query="+encodeURIComponent(q),{headers:{Accept:"application/sparql-results+json"}}); if(!r.ok) throw new Error("Wikidata "+r.status); return (await r.json()).results.bindings; }
async function countrySights(c){
  const hit=discCache("sights5."+c.q); if(hit) return hit;
  const all={}; const queue=SIGHT_TYPES.slice();
  const one=async([qid,label,group])=>{
    const cls = qid==="Q9259"? `?item wdt:P1435 wd:Q9259` : `?item wdt:P31 wd:${qid}`;
    const q=`SELECT ?item ?links ?coord ?img WHERE { ${cls}; wdt:P17 wd:${c.q}; wdt:P625 ?coord; wikibase:sitelinks ?links. FILTER(?links >= 2) FILTER NOT EXISTS { ?item wdt:P17 ?other. FILTER(?other != wd:${c.q}) } OPTIONAL{?item wdt:P18 ?img} } ORDER BY DESC(?links) LIMIT 300`;
    try{ const rows=await Promise.race([sparql(q), new Promise((_,rej)=>setTimeout(()=>rej(new Error("slow")),25000))]);
      rows.forEach(b=>{ const id=b.item.value.split("/").pop(); const m=(b.coord.value.match(/Point\(([-\d.e]+) ([-\d.e]+)\)/)||[]);
        if(!m[1]) return; const prev=all[id];
        const row={id,links:+b.links.value,lat:+m[2],lon:+m[1],img:b.img?b.img.value:"",type:label,group,whs:qid==="Q9259"||(prev&&prev.whs)};
        if(!prev||qid!=="Q9259") all[id]=Object.assign({},prev||{},row,{whs:row.whs}); }); }catch(e){}
  };
  const workers=Array.from({length:6},async()=>{ while(queue.length) await one(queue.shift()); });
  await Promise.all(workers);
  const list=Object.values(all);
  // how much each kind of place matters to a visitor: many office towers and minor peaks have lots of
  // Wikipedia pages without being somewhere people go
  const W={skyscraper:.3,tower:.45,"observation tower":.9,mountain:.55,church:.6,island:.6,park:.6,fortification:.7,monument:.7,lake:.8,"shopping mall":.8,museum:1.25,"art museum":1.3,mosque:1.2,"tourist attraction":1.2,"national park":1.2,waterfall:1.1,"theme park":1};
  // world-famous places (60+ language editions) count in full whatever their type
  const score=x=>(x.whs?10+x.links*.5:0)+(x.links>=60? x.links : x.links*(W[x.type]!=null?W[x.type]:1));
  const famous=list.filter(x=>(x.links>=15||x.whs)&&score(x)>=14).sort((a,b)=>score(b)-score(a)).slice(0,30);
  const offbeat=list.filter(x=>x.img&&x.links>=2&&x.links<=12&&!x.whs).sort((a,b)=>b.links-a.links).slice(0,36);
  const ids=[...new Set([...famous,...offbeat].map(x=>x.id))];
  const names={};
  for(let i=0;i<ids.length;i+=60){ try{ const vals=ids.slice(i,i+60).map(x=>"wd:"+x).join(" ");
      const rows=await sparql(`SELECT ?item ?l ?d ?wiki WHERE { VALUES ?item { ${vals} } ?item rdfs:label ?l FILTER(lang(?l)="en") OPTIONAL{ ?item schema:description ?d FILTER(lang(?d)="en") } OPTIONAL{ ?wiki schema:about ?item; schema:isPartOf <https://en.wikipedia.org/> } }`);
      rows.forEach(b=>{ const id=b.item.value.split("/").pop(); names[id]={name:b.l.value,desc:b.d?b.d.value:"",wiki:b.wiki?decodeURIComponent(b.wiki.value.split("/wiki/")[1]).replace(/_/g," "):""}; }); }catch(e){} }
  const fin=x=>Object.assign({},x,names[x.id]||{}); const ok=x=>x.name&&!/^Q\d+$/.test(x.name);
  const v={famous:famous.map(fin).filter(ok),offbeat:offbeat.map(fin).filter(ok)};
  return (v.famous.length||v.offbeat.length)? discCache("sights5."+c.q,v) : v;
}
function thumb(img,w){ if(!img) return ""; return img.replace(/^http:/,"https:")+(img.includes("?")?"&":"?")+"width="+(w||320); }

// Road trips: every itinerary written by travellers on Wikivoyage, matched to countries through Wikidata,
// plus well-known scenic routes recorded on Wikidata. Built once on the device, then kept for 30 days.
const ROADTY=["Q34442","Q1406331","Q83620","Q269949"];
function itinKind(title,types){
  if(types.some(t=>ROADTY.includes(t))||/\b(road|route|highway|drive|driving|coast|loop|circle|ring|car|motorway|byway|parkway|scenic)\b/i.test(title)) return /\b(rail|train|railway|express)\b/i.test(title)?"rail":"road";
  if(/\b(rail|train|railway|express|metro)\b/i.test(title)) return "rail";
  if(/\b(trail|walk|walking|hike|hiking|path|camino|way of|pilgrim|trek)\b/i.test(title)) return "walk";
  if(/\b(cycl|bike|bicycle)/i.test(title)) return "cycle";
  if(/\b(boat|ferry|cruise|river|canal|sail)\b/i.test(title)) return "boat";
  return "other";
}
async function allItins(){
  const hit=loadJSON("ts.itins"); if(hit&&Date.now()-hit.at<30*864e5&&hit.v.length) return hit.v;
  let pages=[], cont={};
  for(let i=0;i<4;i++){ const d=await wvGet(Object.assign({action:"query",generator:"categorymembers",gcmtitle:"Category:Itineraries",gcmnamespace:"0",gcmlimit:"max",prop:"pageprops",ppprop:"wikibase_item"},cont));
    pages=pages.concat((d.query&&d.query.pages)||[]); if(!d.continue||!d.continue.gcmcontinue) break; cont={gcmcontinue:d.continue.gcmcontinue}; }
  const q2t={}; pages.forEach(p=>{ const q=p.pageprops&&p.pageprops.wikibase_item; if(q) q2t[q]=p.title; });
  const ids=Object.keys(q2t), info={};
  for(let i=0;i<ids.length;i+=150){ try{ const rows=await sparql(`SELECT ?item ?c ?d ?ty WHERE { VALUES ?item { ${ids.slice(i,i+150).map(x=>"wd:"+x).join(" ")} } OPTIONAL{ ?item wdt:P17 ?c } OPTIONAL{ ?item schema:description ?d FILTER(lang(?d)="en") } OPTIONAL{ ?item wdt:P31 ?ty } }`);
      rows.forEach(b=>{ const id=b.item.value.split("/").pop(); const o=info[id]||(info[id]={c:new Set(),ty:new Set(),d:""}); if(b.c) o.c.add(b.c.value.split("/").pop()); if(b.ty) o.ty.add(b.ty.value.split("/").pop()); if(b.d) o.d=b.d.value; }); }catch(e){} }
  const v=ids.filter(id=>info[id]&&info[id].c.size).map(id=>({t:q2t[id],id,c:[...info[id].c],k:itinKind(q2t[id],[...info[id].ty]),d:info[id].d}));
  if(v.length) saveJSON("ts.itins",{at:Date.now(),v}); return v;
}
async function roadTrips(c){
  const hit=discCache("trips."+c.q); if(hit) return hit;
  const q=`SELECT DISTINCT ?item ?l ?d ?links ?wp ?wv WHERE {
    { ?item wdt:P31/wdt:P279? wd:Q1406331 } UNION { VALUES ?ty { wd:Q34442 wd:Q83620 wd:Q269949 } ?item wdt:P31 ?ty. ?wvx schema:about ?item; schema:isPartOf <https://en.wikivoyage.org/> }
    ?item wdt:P17 wd:${c.q}; wikibase:sitelinks ?links; rdfs:label ?l FILTER(lang(?l)="en")
    OPTIONAL{ ?item schema:description ?d FILTER(lang(?d)="en") }
    OPTIONAL{ ?wp schema:about ?item; schema:isPartOf <https://en.wikipedia.org/> }
    OPTIONAL{ ?wv schema:about ?item; schema:isPartOf <https://en.wikivoyage.org/> } } ORDER BY DESC(?links) LIMIT 30`;
  const [it,sc]=await Promise.allSettled([allItins(), sparql(q)]);
  const mine=(it.value||[]).filter(x=>x.c.includes(c.q)); const have=new Set(mine.map(x=>x.id));
  const name=u=>u?decodeURIComponent(u.split("/wiki/")[1]).replace(/_/g," "):"";
  const seen=new Set(); const extra=[];
  (sc.value||[]).forEach(b=>{ const id=b.item.value.split("/").pop(); if(have.has(id)||seen.has(id)) return; seen.add(id);
    extra.push({id,t:name(b.wv&&b.wv.value)||b.l.value,d:b.d?b.d.value:"",links:+b.links.value,wp:name(b.wp&&b.wp.value),wv:name(b.wv&&b.wv.value),k:"road"}); });
  // routes with a Wikivoyage page are proper road trips; the rest are well-known scenic routes
  const road=mine.filter(x=>x.k==="road").concat(extra.filter(x=>x.wv));
  const scenic=extra.filter(x=>!x.wv&&x.wp&&x.links>=2);
  const v={road,other:mine.filter(x=>x.k!=="road"),scenic};
  return (it.status==="fulfilled"&&sc.status==="fulfilled")? discCache("trips."+c.q,v) : v;
}
async function scenicDetail(x){
  const r=await fetch("https://en.wikipedia.org/api/rest_v1/page/summary/"+encodeURIComponent(x.wp.replace(/ /g,"_"))); const j=await r.json();
  return {title:x.t,lead:j.extract||x.d,stops:[],sections:[],wiki:x.wp,scenic:true};
}
async function itineraryDetail(title){
  const hit=discCache("itin."+title); if(hit) return hit;
  const d=await wvGet({action:"parse",page:title,prop:"wikitext",redirects:"1"}); const wt=(d.parse&&d.parse.wikitext)||"";
  const secs=wtSections(wt); const stops=[]; const seen=new Set();
  const re=/\{\{\s*(marker|listing|see|do|eat|sleep|go|city|drink|buy)\b([^{}]|\{\{[^{}]*\}\})*\}\}/gi; let m;
  while((m=re.exec(wt))){ const tpl=m[0]; const la=parseFloat(wtParam(tpl,"lat")), lo=parseFloat(wtParam(tpl,"long")); const name=wtClean(wtParam(tpl,"name"));
    const type=m[1].toLowerCase(); if(!isFinite(la)||!isFinite(lo)||!name||seen.has(name)) continue; if(["eat","sleep","drink","buy"].includes(type)) continue; seen.add(name);
    stops.push({name:name.slice(0,60),lat:la,lon:lo,type}); }
  const lead=wtClean(wt.split(/\n==/)[0]).split(/(?<=[.!?])\s+/).slice(0,4).join(" ");
  const pick=re2=>{ const s=secs.find(x=>re2.test(x.title)); return s? wtClean(s.body).split(/(?<=[.!?])\s+/).slice(0,4).join(" ") : ""; };
  const v={title,lead,understand:pick(/^understand/i),prepare:pick(/^prepare/i),getin:pick(/^get in/i),stops:stops.slice(0,40),sections:secs.filter(s=>s.level===2).map(s=>s.title)};
  return discCache("itin."+title,v);
}

/* ---------- builder screen ---------- */
function bState(){ if(!S.b){ S.b=loadJSON("ts.builder")||{style:"famous",road:false,picks:{},country:"",title:"",start:"",end:"",who:""}; } return S.b; }
function bSave(){ saveJSON("ts.builder",S.b); }
async function bLoad(c){
  const B=bState(); if(!c) return; S.bData=S.bData||{}; if(S.bData.q===c.q&&!S.bData.error) return;
  S.bData={q:c.q,busy:true,guideBusy:true}; render();
  const gp=countryGuide(c).catch(()=>null).then(async g=>{ let wdc=null; if(!g||!(g.cities||[]).some(x=>x.lat!=null)){ try{ wdc=await wdCities(c); }catch(e){} }
    if(S.bData&&S.bData.q===c.q){ S.bData.guide=g||undefined; S.bData.wdCities=wdc; S.bData.guideBusy=false; render(); } return g; });
  const [g,s,r]=await Promise.allSettled([gp,countrySights(c),roadTrips(c)]);
  if(!S.bData||S.bData.q!==c.q) return;
  S.bData={q:c.q,guide:g.value||undefined,wdCities:S.bData.wdCities,sights:s.value,trips:r.value,error:(!g.value&&s.status==="rejected")?"Couldn't reach the travel guides. Check your connection.":null};
  render();
}
function suggestionList(B,data){
  const g=data.guide||{}, s=data.sights||{famous:[],offbeat:[]};
  if(B.style==="famous"){
    const dest=[...(g.cities||[]).map(x=>Object.assign({kind:"City"},x)),...(g.others||[]).map(x=>Object.assign({kind:"Highlight"},x))].filter(x=>x.lat!=null);
    const sights=s.famous.map(x=>({name:x.name,desc:x.desc||x.type,lat:x.lat,lon:x.lon,img:x.img,kind:x.whs?"World Heritage":x.type,qid:x.id,wiki:x.wiki}));
    return [...dest,...sights].filter((x,i,a)=>a.findIndex(y=>y.name.toLowerCase()===x.name.toLowerCase())===i);
  }
  return s.offbeat.map(x=>({name:x.name,desc:x.desc||x.type,lat:x.lat,lon:x.lon,img:x.img,kind:x.type,qid:x.id,wiki:x.wiki}));
}
function pickKey(x){ return slug(x.name)+"@"+(+x.lat).toFixed(2); }
/* The trip builder, in three steps: 1 basics, 2 pick places, 3 arrange the days, then create. */
const PACE={relaxed:[2,"1–2 a day"],balanced:[3,"2–3 a day"],packed:[4,"3–4 a day"]};
const INTERESTS={
  "History and culture":/world heritage|castle|palace|archaeolog|cathedral|lighthouse|museum|mosque|church|temple|fort|mausoleum|monument|monastery|cultural|attraction/i,
  "Modern sights":/skyscraper|tower|shopping|theme park|amusement|artificial island/i,
  "Nature":/waterfall|glacier|volcano|canyon|cave|hot spring|national park|viewpoint|fjord|lake|desert|oasis|wadi|island|park|garden|mountain/i,
  "Beaches":/beach/i,
  "Towns and cities":/^(city|highlight)$/i};
function bDays(B){ return B.start&&B.end&&B.end>=B.start? Math.round((dateObj(B.end)-dateObj(B.start))/864e5)+1 : 0; }
function bPer(B){ return (PACE[B.pace||"balanced"]||PACE.balanced)[0]; }
function bFits(B,x){ const ins=B.interests||[]; return ins.some(k=>INTERESTS[k]&&INTERESTS[k].test(x.kind||"")); }
function viewBuilder(){
  const B=bState(); const c=countryByName(B.country); const D=S.bData&&c&&S.bData.q===c.q? S.bData : null;
  if(c&&!D) setTimeout(()=>bLoad(c),0);
  const step=S.bStep||1;
  const head=(n,title,sub)=>`<div class="spread" style="margin-bottom:4px"><span class="eyebrow">Step ${n} of 3</span>${n>1?`<button class="linkbtn" data-b-step="${n-1}">Back</button>`:""}</div><h2 style="margin:0 0 4px">${title}</h2><p class="small muted" style="margin:0 0 14px">${sub}</p>`;
  if(step===1) return bStep1(B,c,head);
  if(!c){ S.bStep=1; return bStep1(B,c,head); }
  if(step===2) return bStep2(B,c,D,head);
  return bStep3(B,c,D,head);
}
function chip(on,attr,label,extra){ return `<button class="chipbtn ${on?"on":""} ${extra||""}" aria-pressed="${on}" ${attr}>${esc(label)}</button>`; }
function bStep1(B,c,head){
  const n=bDays(B), ok=c&&n>0&&n<=90;
  return `<div class="builder"><div class="card">${head(1,B.forTrip?"Choose places for "+esc(B.title||"your trip"):"Plan a trip","Tell us the basics. Next you'll pick the places you'd like to see.")}
    <form class="form" data-builder-form onsubmit="return false">
      <div><label for="b-country">Country</label><select id="b-country" class="field"><option value="">Choose a country</option>${(COUNTRIES||[]).slice().sort((a,b)=>a.name.localeCompare(b.name)).map(x=>`<option value="${esc(x.name)}" ${c&&c.q===x.q?"selected":""}>${esc(x.name)}</option>`).join("")}</select></div>
      ${c?"":`<div class="chips" aria-label="Popular countries">${POPULAR.filter(n=>countryByName(n)).map(n=>chip(false,`data-b-country="${esc(n)}"`,n)).join("")}</div>`}
      ${bCalendar(B)}
      ${B.forTrip?"":`<div class="two"><div><label for="b-title">Trip name</label><input id="b-title" value="${esc(B.title)}" placeholder="${esc(c?c.name+" trip":"e.g. Japan in spring")}"></div><div><label for="b-who">Who's going</label><input id="b-who" value="${esc(B.who)}" placeholder="Names, separated by commas"></div></div>`}
    </form>
    ${c?bCityPicker(B,c):""}
    <h3 class="bh">What kind of trip</h3>
    <div class="choice three" role="radiogroup" aria-label="Trip style">
      ${[["famous","The classics","First visit: the places most people come for"],["offbeat","Hidden gems","Beautiful places with fewer crowds"],["mix","A mix","Some of both"]].map(([k,l,d])=>`<button role="radio" aria-checked="${(B.style||"famous")===k}" data-b-style="${k}"><strong>${l}</strong><span>${d}</span></button>`).join("")}
    </div>
    <h3 class="bh">You like <span class="small muted" style="font-weight:500">(optional)</span></h3>
    <div class="chips">${Object.keys(INTERESTS).map(k=>chip((B.interests||[]).includes(k),`data-b-int="${esc(k)}"`,k)).join("")}</div>
    <h3 class="bh">Food</h3>
    <div class="chips">${[["vegetarian","Vegetarian"],["vegan","Vegan"],["any","Anything"]].map(([k,l])=>chip((B.food||"any")===k,`data-b-food="${k}"`,l,"food")).join("")}</div>
    <p class="small muted" style="margin:6px 0 0">Used for the restaurant ideas in each day.</p>
    <h3 class="bh">Pace</h3>
    <div class="seg wide" role="group" aria-label="Pace">${Object.entries(PACE).map(([k,[,l]])=>`<button data-b-pace="${k}" aria-pressed="${(B.pace||"balanced")===k}">${l}</button>`).join("")}</div>
    ${c?`<label class="switch" style="margin-top:14px"><input type="checkbox" id="b-road" ${B.road?"checked":""}><span><strong>Make it a road trip</strong><br><span class="small muted">See famous road trips in ${esc(c.name)} and build the trip along one.</span></span></label>`:""}
  </div>
  <div class="buildbar"><span class="small">${n?`<strong>${n}</strong> day${n===1?"":"s"}${c?" in "+esc(c.name):""}`:"Add a country and dates"}</span><button class="btn primary" data-b-step="2" ${ok?"":"disabled"}>Show me places</button></div>
  ${B.forTrip?"":`<p class="small muted" style="text-align:center">Already have a plan? <button class="linkbtn" data-home>Upload a trip file on the home page</button></p>`}
  </div>`;
}
const POPULAR=["Italy","Japan","Portugal","Spain","France","Greece","Iceland","United Arab Emirates","Thailand","United States","India","Norway"];
// the country's main cities: Wikivoyage's "Cities" list (travellers' pick of the nine best), else the
// best-known cities on Wikidata
async function wdCities(c){
  const hit=discCache("cities6."+c.q); if(hit) return hit;
  // the capital, plus present-day cities that are written about in many languages
  const rows=await withTimeout(sparql(`SELECT ?item ?l ?d ?coord ?links WHERE {
    { wd:${c.q} wdt:P36 ?item } UNION { VALUES ?t { wd:Q515 wd:Q1549591 wd:Q5119 wd:Q1637706 wd:Q200250 } ?item wdt:P31/wdt:P279? ?t; wdt:P17 wd:${c.q}. }
    ?item wdt:P625 ?coord; wikibase:sitelinks ?links; rdfs:label ?l FILTER(lang(?l)="en")
    FILTER NOT EXISTS { ?item wdt:P576 ?gone } ?item wdt:P1082 ?pop. FILTER(?pop >= 20000)
    OPTIONAL{ ?item schema:description ?d FILTER(lang(?d)="en") } } ORDER BY DESC(?links) LIMIT 60`),25000);
  const seen=new Set(), out=[];
  rows.forEach(b=>{ const id=b.item.value.split("/").pop(), name=b.l.value; if(seen.has(id)||seen.has(name)||+b.links.value<25) return; seen.add(id); seen.add(name);
    const m=b.coord.value.match(/Point\(([-\d.e]+) ([-\d.e]+)\)/); if(!m) return;
    out.push({name,desc:b.d?b.d.value:"",lat:+m[2],lon:+m[1],qid:id}); });
  const v=out.slice(0,10); return v.length? discCache("cities6."+c.q,v) : v;
}
function bCities(D){ const g=D&&D.guide; const list=((g&&g.cities)||[]).filter(x=>x.lat!=null); return list.length? list : (D&&D.wdCities)||[]; }
function bCityPicker(B,c){
  const D=S.bData&&S.bData.q===c.q? S.bData : null; const list=bCities(D); const chosen=B.cities||[];
  const waiting=!D||(!list.length&&(D.busy||D.guideBusy));
  return `<h3 class="bh">Which cities? <span class="small muted" style="font-weight:500;text-transform:none;letter-spacing:0">(pick any, or skip and see the whole country)</span></h3>
    ${waiting?`<p class="small muted">Finding the main cities in ${esc(c.name)}…</p>`:!list.length?`<p class="small muted">Couldn't load the cities just now. You can carry on and pick places across ${esc(c.name)}.</p>`
    :`<div class="citygrid">${list.slice(0,12).map(x=>{ const on=chosen.includes(x.name); return `<button class="citybtn ${on?"on":""}" aria-pressed="${on}" data-b-city="${esc(x.name)}"><span class="cb-top"><strong>${esc(x.name)}</strong><span class="cb-tick" aria-hidden="true">${on?"✓":"+"}</span></span>${x.desc?`<span class="small muted clamp2">${esc(cleanDesc(x.desc))}</span>`:""}</button>`; }).join("")}</div>`}`;
}
/* Trip dates: one calendar. Tap the first day, then the last; days before today can't be picked,
   and once a start is chosen, neither can days before it (or more than 90 days after it). */
const CAL_MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
function calMonthAdd(ym,n){ const [y,m]=ym.split("-").map(Number); const d=new Date(y,m-1+n,1); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"); }
function bCalendar(B){
  const today=todayISO(), thisMonth=today.slice(0,7);
  if(B.start&&B.start<today){ B.start=""; B.end=""; }
  if(B.end&&B.start&&B.end<B.start) B.end="";
  let view=S.calView||(B.start||today).slice(0,7); if(view<thisMonth) view=thisMonth; S.calView=view;
  const picking=B.start&&!B.end, maxEnd=B.start?addDays(B.start,89):"";
  const month=ym=>{ const [y,m]=ym.split("-").map(Number); const first=new Date(y,m-1,1), days=new Date(y,m,0).getDate(), lead=(first.getDay()+6)%7;
    let cells=""; for(let i=0;i<lead;i++) cells+=`<span></span>`;
    for(let d=1;d<=days;d++){ const iso=ym+"-"+String(d).padStart(2,"0");
      const off=iso<today||(picking&&(iso<B.start||iso>maxEnd));
      const cls=[iso===B.start?"start":"",iso===B.end?"end":"",B.start&&B.end&&iso>B.start&&iso<B.end?"in":"",iso===today?"today":""].filter(Boolean).join(" ");
      cells+=`<button type="button" class="calday ${cls}" data-cal-day="${iso}" ${off?"disabled":""} aria-pressed="${iso===B.start||iso===B.end}" aria-label="${esc(fmtDay(iso,true))} ${y}">${d}</button>`; }
    return `<div class="calmonth"><div class="calhead">${CAL_MON[m-1]} ${y}</div><div class="calgrid"><span class="dow">Mo</span><span class="dow">Tu</span><span class="dow">We</span><span class="dow">Th</span><span class="dow">Fr</span><span class="dow">Sa</span><span class="dow">Su</span>${cells}</div></div>`; };
  const n=bDays(B);
  const yr=iso=>" "+iso.slice(0,4);
  const summary=!B.start? `<strong>Pick your first day</strong>` : !B.end? `<strong>${esc(fmtDay(B.start,true))+yr(B.start)}</strong> <span class="muted">→ now pick your last day</span>`
    : `<strong>${esc(fmtDay(B.start,true))} – ${esc(fmtDay(B.end,true))+yr(B.end)}</strong> <span class="muted">· ${n} day${n===1?"":"s"}, ${n-1} night${n-1===1?"":"s"}</span>`;
  return `<div class="cal" role="group" aria-label="Trip dates">
    <div class="calbar"><span class="small">${summary}</span>${B.start?`<button type="button" class="linkbtn small" data-cal-clear>Clear dates</button>`:""}</div>
    <div class="calnav"><button type="button" class="btn sm" data-cal-nav="-1" aria-label="Previous month" ${view<=thisMonth?"disabled":""}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><button type="button" class="btn sm" data-cal-nav="1" aria-label="Next month"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button></div>
    <div class="calmonths">${month(view)}${month(calMonthAdd(view,1))}</div>
  </div>`;
}
function bAreaOf(D,x){ const cs=(D&&D.guide&&D.guide.cities||[]).filter(c=>c.lat!=null); let best=null,bd=1e9; cs.forEach(c=>{ const d=kmBetween(c,x); if(d<bd){bd=d;best=c;} }); return best&&bd<70? best.name : ""; }
function bList(B,D,tab){
  const list=suggestionList({style:tab},D).filter(x=>x.lat!=null);
  // sights first (what you like, then best known), towns and cities after them
  list.forEach((x,i)=>{ x.area=x.area||bAreaOf(D,x); x._fit=bFits(B,x); x._i=i; x._town=/^(city|highlight)$/i.test(x.kind||"")?1:0; x.desc=cleanDesc(x.desc); });
  return list.sort((a,b)=>(b._fit-a._fit)||(a._town-b._town)||(a._i-b._i));
}
function bStep2(B,c,D,head){
  const n=bDays(B), picks=Object.values(B.picks||{}), per=bPer(B);
  const tab=S.bTab||((B.style==="offbeat")?"offbeat":"famous");
  const tabs=[["famous","Must-see"],["offbeat","Hidden gems"]].concat(B.road?[["road","Road trips"]]:[]);
  let body="";
  if(!D||D.busy) body=`<div class="empty">Finding the most recommended places in ${esc(c.name)}… the first time this can take up to a minute.</div>`;
  else if(D.error) body=`<div class="empty">${esc(D.error)} <button class="linkbtn" data-b-retry>Try again</button></div>`;
  else if(tab==="road"){ const trips=D.trips||{road:[],other:[],scenic:[]}; const it=S.bItin;
    body=`${trips.road.length?`<div class="grid cols-2">${trips.road.map(x=>itinCard(x,B)).join("")}</div>`:`<div class="card"><p style="margin:0">No traveller-written road trips for ${esc(c.name)} yet.</p></div>`}
     ${(trips.scenic||[]).length?`<div class="section-head"><h3>Other well-known scenic routes</h3></div><div class="grid cols-2">${trips.scenic.slice(0,8).map(scenicCard).join("")}</div>`:""}
     ${it?itinDetail(it,B):""}`; }
  else { const all=bList(B,D,tab); const areas={}; all.forEach(x=>{ if(x.area) areas[x.area]=(areas[x.area]||0)+1; });
    const mine=(B.cities||[]).map(n=>bCities(D).find(x=>x.name===n)).filter(Boolean);
    const top=[...new Set([...mine.map(x=>x.name),...Object.entries(areas).sort((a,b)=>b[1]-a[1]).map(a=>a[0])])].slice(0,Math.max(7,mine.length));
    const area=S.bArea==="__mine"&&mine.length? "__mine" : top.includes(S.bArea)?S.bArea:"";
    const nearMine=x=>mine.some(m=>m.name===x.name||kmBetween(m,x)<60);
    const list=all.filter(x=>!area||(area==="__mine"?nearMine(x):x.area===area));
    body=`${top.length>1||mine.length?`<div class="chips scrollx">${mine.length?chip(area==="__mine",`data-b-area="__mine"`,"Near your cities"):""}${chip(!area,`data-b-area=""`,"All of "+c.name)}${top.map(a=>chip(area===a,`data-b-area="${esc(a)}"`,a)).join("")}</div>`:""}
      ${list.length?`<div class="picks">${list.slice(0,40).map(x=>pickRow(x,B,c)).join("")}</div>`:`<div class="empty">${tab==="offbeat"?"Not many lesser-known places are recorded for this country yet. Try Must-see.":"No places found."}</div>`}`; }
  const nPick=picks.length+(B.itinPick?(B.itinPick.stops||[]).length:0), need=Math.ceil(nPick/per);
  return `<div class="builder"><div class="card">${head(2,"What would you like to see?",`The places most recommended in ${esc(c.name)}${(B.interests||[]).length?", with what you like first":""}. Add as many as you want.`)}
    <div class="seg wide" role="group" aria-label="Kind of place">${tabs.map(([k,l])=>`<button data-b-tab="${k}" aria-pressed="${tab===k}">${l}</button>`).join("")}</div></div>
    <div style="margin-top:12px">${body}</div>
    ${D&&D.guide&&D.guide.getAround?`<details class="card guide" style="margin-top:14px"><summary>Getting around ${esc(c.name)}</summary>${D.guide.getAround}<p class="small muted">From Wikivoyage (CC BY-SA).</p></details>`:""}
    <div class="buildbar"><span class="small"><strong>${nPick} place${nPick===1?"":"s"} picked</strong>${nPick?`<br><span class="muted">About ${Math.min(need,n)} of your ${n} days${B.itinPick?" · along "+esc(B.itinPick.title):""}</span>`:`<br><span class="muted">Pick at least one to plan your days</span>`}</span><button class="btn primary" data-b-step="3" ${nPick?"":"disabled"}>Plan my days</button></div>
  </div>`;
}
function pickRow(x,B,c){ const k=pickKey(x), on=!!(B.picks&&B.picks[k]);
  return `<div class="pick ${on?"on":""}">${x.img?`<img loading="lazy" alt="" src="${esc(thumb(x.img,200))}" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'noimg'}))">`:noImg(x)}
    <div class="pick-b"><span class="eyebrow">${esc(x.kind||"")}${x.area?" · "+esc(x.area):""}${x._fit?` · <span style="color:var(--accent)">you like this</span>`:""}</span><strong>${esc(x.name)}</strong>
    ${x.desc&&x.desc.toLowerCase()!==(x.kind||"").toLowerCase()?`<span class="small muted clamp2">${esc(x.desc)}</span>`:""}${reviewLinks({region:c.name},x)}</div>
    <button class="btn addbtn ${on?"primary":""}" aria-pressed="${on}" aria-label="${on?"Remove "+esc(x.name):"Add "+esc(x.name)}" data-b-pick="${esc(k)}" data-b-name="${esc(x.name)}" data-b-lat="${x.lat}" data-b-lon="${x.lon}">${on?"✓":"+"}</button></div>`;
}
// Arrange the picks into days: nearest-neighbour order (or along the road trip), filled up to the pace,
// starting a new day when the next place is a long way from the day's first stop.
function cleanDesc(v){ return String(v||"").replace(/^\s*\([^)]*\)\s*[–—-]?\s*/,"").replace(/^./,c=>c.toUpperCase()); }
// Many road trips cross borders (E45 runs from Sicily to Denmark). Keep the stops inside this country:
// inside the box around the country's known places, and near at least one of them.
function inCountry(stops,D){
  const known=[...((D&&D.sights&&D.sights.famous)||[]),...((D&&D.sights&&D.sights.offbeat)||[]),...((D&&D.guide&&D.guide.cities)||[]),...((D&&D.guide&&D.guide.others)||[]),...((D&&D.wdCities)||[])].filter(x=>x&&x.lat!=null&&isFinite(x.lat));
  if(known.length<8) return stops;
  const la=known.map(x=>+x.lat), lo=known.map(x=>+x.lon); const pad=.15;
  const box=[Math.min(...la)-pad,Math.max(...la)+pad,Math.min(...lo)-pad,Math.max(...lo)+pad];
  return stops.filter(s=>s.lat>=box[0]&&s.lat<=box[1]&&s.lon>=box[2]&&s.lon<=box[3]&&known.some(k=>kmBetween(k,s)<60));
}
// Spread the places over the days. They're first put in travel order (along the road trip, or
// nearest-next), then cut into days by a small optimisation: keep each day's travelling short, avoid
// going over the chosen pace, and don't use a new day for places a short hop apart. Leftover days
// stay free at the end. Towns you only pass through on a road trip count as half a stop.
function bArrange(B){
  const n=bDays(B), per=bPer(B), D=S.bData;
  const route=inCountry((B.itinPick&&B.itinPick.stops||[]),D).map((s,i)=>({k:"route"+i,name:s.name,lat:+s.lat,lon:+s.lon,route:true}));
  const picks=Object.entries(B.picks||{}).map(([k,p])=>Object.assign({k},p));
  // a route town you also picked appears once, as your pick
  const same=(r,p)=>normName(r.name)===normName(p.name)||kmBetween(r,p)<1.5;
  let seq; if(route.length){ seq=route.filter(r=>!picks.some(p=>same(r,p))); picks.forEach(p=>{ let bi=0,bd=1e18; seq.forEach((r,i)=>{ const d=kmBetween(r,p); if(d<bd){bd=d;bi=i;} }); seq.splice(bi+1,0,p); }); }
  else seq=orderByNearest(picks);
  const L=seq.length, out=[]; const empty=()=>{ for(let i=0;i<n;i++) out.push({date:addDays(B.start,i),stops:[]}); return out; };
  if(!L||!n) return empty();
  const w=p=>p.route?.5:1, hop=[0]; for(let i=1;i<L;i++) hop.push(kmBetween(seq[i-1],seq[i]));
  const DAY=80, OVER=250; // a new day "costs" 80 km of driving; each stop over the pace costs 250 km
  const H=[0], Wt=[0]; for(let i=0;i<L;i++){ H.push(H[i]+hop[i]); Wt.push(Wt[i]+w(seq[i])); }
  const cost=(a,b)=>{ const km=H[b+1]-H[a+1], size=Wt[b+1]-Wt[a]; return DAY+km+Math.max(0,size-per)*OVER; };
  const m=Math.min(n,L); const INF=1e18;
  // f[d][i]: best cost of putting the first i places into d days; cut[d][i] remembers the split
  const f=Array.from({length:m+1},()=>new Array(L+1).fill(INF)), cut=Array.from({length:m+1},()=>new Array(L+1).fill(0)); f[0][0]=0;
  for(let d=1;d<=m;d++) for(let i=1;i<=L;i++) for(let j=d-1;j<i;j++){ if(f[d-1][j]>=INF) continue; const v=f[d-1][j]+cost(j,i-1); if(v<f[d][i]){ f[d][i]=v; cut[d][i]=j; } }
  let best=1; for(let d=1;d<=m;d++) if(f[d][L]<f[best][L]) best=d;
  const groups=[]; let i=L; for(let d=best;d>=1;d--){ const j=cut[d][i]; groups.unshift(seq.slice(j,i)); i=j; }
  for(let k=0;k<n;k++) out.push({date:addDays(B.start,k),stops:(groups[k]||[]).map(p=>({k:p.k,name:p.name,lat:+p.lat,lon:+p.lon,route:!!p.route}))});
  return out;
}
function bPlanFresh(B){ const sig=JSON.stringify([Object.keys(B.picks||{}).sort(),B.itinPick&&B.itinPick.title,B.start,B.end,B.pace]); if(!S.bPlan||S.bPlan.sig!==sig) S.bPlan={sig,days:bArrange(B)}; return S.bPlan.days; }
function bDayTitle(D,st){ if(!st.length) return "Free day";
  const towns=new Set((D&&D.guide?[...(D.guide.cities||[]),...(D.guide.others||[])]:[]).map(c=>c.name));
  const t=st.filter(p=>towns.has(p.name)).map(p=>p.name), sights=st.filter(p=>!towns.has(p.name)).map(p=>p.name);
  const and=a=>a.length<3? a.join(" and ") : a.slice(0,-1).join(", ")+" and "+a[a.length-1];
  if(t.length) return and(t)+(sights.length?": "+sights[0]+(sights.length>1?" and more":""):"");
  const a=bAreaOf(D,st[0]); const head=sights.slice(0,2).join(" and ")+(sights.length>2?" and more":"");
  return a? a+": "+head : head; }
const DAYCOLS=["#7B3FA0","#D9480F","#C2185B","#1565C0","#5D4037","#B71C1C","#37474F","#0B5F73","#2E7D32"];
function bStep3(B,c,D,head){
  const days=bPlanFresh(B); const n=days.length; const used=days.filter(d=>d.stops.length).length;
  return `<div class="builder"><div class="card">${head(3,"Your days",`${used} of ${n} days planned, grouped by area so drives stay short. Move a place to another day, or ask for ideas on a free day.`)}</div>
    <div class="planlist">${days.map((d,i)=>`<div class="card planday" style="border-left:5px solid ${DAYCOLS[i%DAYCOLS.length]}">
      <div class="spread"><span class="eyebrow">${esc(fmtDay(d.date,true))}</span>${d.stops.length?`<span class="small muted">${d.stops.length} place${d.stops.length===1?"":"s"}</span>`:""}</div>
      <strong>${esc(bDayTitle(D,d.stops))}</strong>
      ${d.stops.length?`<ul class="planstops">${d.stops.map(p=>`<li><span>${esc(p.name)}</span>${p.route?`<span class="small muted">on the route</span>`:`<span class="row" style="gap:6px;flex-wrap:nowrap"><label class="sr" for="mv-${esc(p.k)}">Move ${esc(p.name)}</label><select id="mv-${esc(p.k)}" class="field sm" data-b-move="${esc(p.k)}" data-from="${i}">${days.map((x,j)=>`<option value="${j}" ${j===i?"selected":""}>${esc(fmtDay(x.date,true))}</option>`).join("")}</select><button class="btn sm" aria-label="Remove ${esc(p.name)}" data-b-unpick="${esc(p.k)}">✕</button></span>`}</li>`).join("")}</ul>`
        :`<div class="row" style="margin-top:6px"><button class="btn sm" data-b-suggest="${i}" ${D&&!D.busy?"":"disabled"}>Suggest something</button><span class="small muted">or keep it free</span></div>`}
    </div>`).join("")}</div>
    <div class="buildbar"><span class="small">You can change anything later in Days and Explore.</span><button class="btn primary" data-b-create ${used?"":"disabled"}>${B.forTrip?"Add to my trip":"Create trip"}</button></div>
  </div>`;
}
function bSuggest(i){ const B=bState(), c=countryByName(B.country), D=S.bData; if(!c||!D) return;
  const days=bPlanFresh(B); const near=[]; for(let k=1;k<days.length&&!near.length;k++){ [days[i-k],days[i+k]].forEach(d=>{ if(d&&d.stops.length) near.push(...d.stops); }); }
  const taken=new Set(Object.keys(B.picks||{}));
  const pool=[...bList(B,D,"famous"),...bList(B,D,"offbeat")].filter(x=>!taken.has(pickKey(x)));
  if(!pool.length){ toast("No more ideas for this country."); return; }
  const score=x=>near.length? Math.min(...near.map(p=>kmBetween(p,x))) - (x._fit?20:0) : x._i;
  pool.sort((a,b)=>score(a)-score(b)); const pick=pool.slice(0,Math.min(bPer(B),2));
  B.picks=B.picks||{}; pick.forEach(x=>{ B.picks[pickKey(x)]={name:x.name,lat:x.lat,lon:x.lon}; });
  const sig=S.bPlan.sig; days[i].stops=pick.map(x=>({k:pickKey(x),name:x.name,lat:x.lat,lon:x.lon}));
  bSave(); S.bPlan={sig:JSON.stringify([Object.keys(B.picks).sort(),B.itinPick&&B.itinPick.title,B.start,B.end,B.pace]),days};
  render(); toast("Added "+pick.map(x=>x.name).join(" and "));
}
function sugCard(x,B){ const k=pickKey(x), on=!!(B.picks&&B.picks[k]);
  return `<div class="sug ${on?"on":""}">${x.img?`<img loading="lazy" alt="" src="${esc(thumb(x.img,360))}" onerror="this.style.visibility='hidden'">`:`<div class="noimg"></div>`}
   <div class="sug-b"><span class="eyebrow">${esc(x.kind||"")}</span><strong>${esc(x.name)}</strong>${x.desc&&x.desc.toLowerCase()!==(x.kind||"").toLowerCase()?`<span class="small muted">${esc(x.desc)}</span>`:""}
   <div class="row" style="margin-top:6px"><button class="btn ${on?"primary":""}" data-b-pick="${esc(k)}" data-b-name="${esc(x.name)}" data-b-lat="${x.lat}" data-b-lon="${x.lon}">${on?"Added ✓":"Add"}</button>${x.wiki?srcLink("About","https://en.wikipedia.org/wiki/"+encodeURIComponent(x.wiki)):x.link?srcLink("Guide","https://en.wikivoyage.org/wiki/"+encodeURIComponent(x.link)):""}</div></div></div>`; }
const KIND={road:"Road trip",rail:"By train",walk:"Walking",cycle:"Cycling",boat:"By boat",other:"Itinerary"};
function itinCard(x,B){ const on=B.itinPick&&B.itinPick.title===x.t;
  return `<div class="card ${on?"alertbox ok":""}"><div class="spread"><h3>${esc(x.t)}</h3><span class="pill s-optional">${esc(KIND[x.k]||"Itinerary")}</span></div>
   <p class="small" style="margin:6px 0">${esc(x.d?x.d.charAt(0).toUpperCase()+x.d.slice(1):"Traveller-written route guide.")}</p><div class="row"><button class="btn ${on?"primary":""}" data-b-itin="${esc(x.t)}">${on?"Chosen ✓":"See route"}</button>${srcLink("Wikivoyage","https://en.wikivoyage.org/wiki/"+encodeURIComponent(x.t))}</div></div>`; }
function scenicCard(x){ return `<div class="card"><div class="spread"><h3>${esc(x.t)}</h3><span class="pill s-optional">Scenic route</span></div><p class="small" style="margin:6px 0">${esc(x.d?x.d.charAt(0).toUpperCase()+x.d.slice(1):"")}</p><div class="row"><button class="btn" data-b-scenic="${esc(x.id)}">Read about it</button>${srcLink("Wikipedia","https://en.wikipedia.org/wiki/"+encodeURIComponent(x.wp))}</div></div>`; }
function itinDetail(it,B){
  if(it.busy) return `<div class="card" style="margin-top:12px">Loading ${esc(it.title)}…</div>`;
  if(it.error) return `<div class="card" style="margin-top:12px">${esc(it.error)}</div>`;
  const on=B.itinPick&&B.itinPick.title===it.title;
  return `<div class="card" style="margin-top:12px" id="itin-detail"><div class="spread"><h3>${esc(it.title)}</h3><button class="btn" data-b-itin-close>Close</button></div>
   ${miniRoute(it.stops)}
   ${it.lead?`<p>${esc(it.lead)}</p>`:""}${it.understand&&it.understand.slice(0,40)!==(it.lead||"").slice(0,40)?`<p class="small"><strong>Understand.</strong> ${esc(it.understand)}</p>`:""}${it.prepare?`<p class="small"><strong>Prepare.</strong> ${esc(it.prepare)}</p>`:""}
   ${it.stops.length?`<p class="small" style="margin-bottom:4px"><strong>${it.stops.length} stops along the way</strong>${(()=>{ const c=countryByName(B.country); const n=inCountry(it.stops,S.bData).length; return n<it.stops.length&&c? ` · <span class="muted">${n} of them in ${esc(c.name)}; the rest are in other countries and won't be added</span>` : ""; })()}</p><ol class="small" style="margin-top:0;padding-left:20px;columns:2 220px">${it.stops.map(s=>`<li>${esc(s.name)}</li>`).join("")}</ol>`:`<p class="small muted">${it.scenic?"There's no traveller route guide for this one yet. Add the highlights you want along it and Tripster orders them into a drive.":"This guide has no mapped stops. You can still pick highlights to go with it."}</p>`}
   <div class="row">${it.stops.length?`<button class="btn primary" data-b-itin-use>${on?"Using this route ✓":"Use this road trip"}</button>`:""}${it.scenic?srcLink("Read on Wikipedia","https://en.wikipedia.org/wiki/"+encodeURIComponent(it.wiki)):srcLink("Read the full route guide","https://en.wikivoyage.org/wiki/"+encodeURIComponent(it.title))}</div></div>`;
}
function miniRoute(stops){
  if(!stops||stops.length<2) return "";
  const lats=stops.map(s=>s.lat), lons=stops.map(s=>s.lon); const x0=Math.min(...lons),x1=Math.max(...lons),y0=Math.min(...lats),y1=Math.max(...lats);
  const W=600,H=260,pad=24;
  const sx=(W-2*pad)/Math.max((x1-x0)*Math.PI/180,1e-6), sy=(H-2*pad)/Math.max(merc(y1)-merc(y0),1e-6), s=Math.min(sx,sy);
  const ox=(W-2*pad-(x1-x0)*Math.PI/180*s)/2, oy=(H-2*pad-(merc(y1)-merc(y0))*s)/2;
  const P=st=>[pad+ox+((st.lon-x0)*Math.PI/180)*s, H-pad-oy-(merc(st.lat)-merc(y0))*s];
  const pts=stops.map(P);
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:var(--map-water);border-radius:10px;margin:8px 0" aria-label="Route sketch"><polyline points="${pts.map(p=>p.map(v=>v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" stroke-dasharray="6 5"/>${pts.map((p,i)=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i===0||i===pts.length-1?7:4.5}" fill="${i===0?"#2F7D4F":i===pts.length-1?"#B42318":"var(--accent)"}" stroke="#fff" stroke-width="1.5"/>`).join("")}</svg>`;
}
function orderByNearest(pts){ if(pts.length<3) return pts; const rest=pts.slice(1), out=[pts[0]]; while(rest.length){ const a=out[out.length-1]; let bi=0,bd=1e18; rest.forEach((p,i)=>{ const d=(p.lat-a.lat)**2+((p.lon-a.lon)*Math.cos(a.lat*Math.PI/180))**2; if(d<bd){bd=d;bi=i;} }); out.push(rest.splice(bi,1)[0]); } return out; }
function createFromBuilder(){
  const B=bState(); const c=countryByName(B.country); if(!c||!B.start||!B.end){ toast("Add a country and both dates."); return; }
  if(B.end<B.start){ toast("The end date is before the start date."); return; }
  const n=bDays(B); if(n>90){ toast("Keep it to 90 days or fewer."); return; }
  const days0=bPlanFresh(B); if(!days0.some(d=>d.stops.length)){ toast("Pick at least one place first."); return; }
  const existing=B.forTrip&&allTrips()[B.forTrip];
  const title=existing? existing.title : (B.title||"").trim()||c.name+" trip";
  let id=existing? existing.id : slug(title)+"-"+B.start.slice(0,4), k2=2; if(!existing) while(allTrips()[id]) id=slug(title)+"-"+B.start.slice(0,4)+"-"+(k2++);
  const places=existing? Object.assign({},existing.places) : {}; const keyFor=name=>{ let base=slug(name).replace(/-/g,"").toUpperCase().slice(0,12)||"PLACE", key=base, i=2; while(places[key]) key=base+(i++); return key; };
  const D=S.bData||{}; let count=0;
  const days=days0.map((d,i)=>{ const keys=d.stops.map(p=>{ const key=keyFor(p.name); places[key]={name:p.name,lat:p.lat,lon:p.lon,area:bAreaOf(D,p)||c.name,added:true}; count++; return key; });
    const old=existing&&(existing.days||[]).find(x=>x.date===d.date);
    const steps=(old?old.steps:[]).concat(keys.map(k=>({time:"",title:places[k].name,place:k})));
    return {date:d.date,title:old&&old.title&&old.title!=="Free day"?old.title:bDayTitle(D,d.stops),color:(old&&old.color)||DAYCOLS[i%DAYCOLS.length],route:keys.length>1?keys:undefined,steps,stay:old&&old.stay}; });
  const notes=[]; if(D.guide&&D.guide.lead) notes.push({title:"About "+c.name,body:D.guide.lead});
  const guide=D.guide&&D.guide.getAround?{title:"Getting around "+c.name,html:D.guide.getAround,source:"https://en.wikivoyage.org/wiki/"+encodeURIComponent(c.wv)}:undefined;
  const t= existing? Object.assign({},existing,{places,days,food:B.food||existing.food,pace:B.pace||existing.pace,guide:existing.guide||guide})
   : {format:"trip-planner/1",id,title,start:B.start,end:B.end,travellers:(B.who||"").split(",").map(s=>s.trim()).filter(Boolean),currency:"GBP",region:c.name,food:B.food||"any",pace:B.pace||"balanced",
    tagline:B.itinPick?`Road trip along ${B.itinPick.title}.`:B.style==="offbeat"?`Off the beaten path in ${c.name}.`:B.style==="mix"?`Highlights and hidden gems of ${c.name}.`:`The highlights of ${c.name}.`,
    places,stays:[],transport:B.road?[{id:"car",kind:"car",title:"Hire car",at:B.start,until:B.end,status:"todo"}]:[],bookings:[],days,checklist:[],notes,links:[{title:"Wikivoyage: "+c.name,url:"https://en.wikivoyage.org/wiki/"+encodeURIComponent(c.wv)}],guide};
  persistTrip(t); if(!existing) S.status[id]={}; S.b=null; S.bStep=1; S.bPlan=null; S.bTab=null; S.bArea=""; try{ localStorage.removeItem("ts.builder"); }catch(e){} S.bItin=null;
  openTrip(id,"overview"); toast((existing?"Added ":"Trip created with ")+count+" places"); ensureWx(t,true);
}
async function builderClick(el){
  const B=bState();
  if(el.dataset.bStyle){ B.style=el.dataset.bStyle; S.bTab=null; bSave(); render(); return true; }
  if(el.dataset.bCountry){ B.country=el.dataset.bCountry; B.picks={}; B.cities=[]; B.itinPick=null; S.bItin=null; S.bArea=""; bSave(); const c=countryByName(B.country); if(c) bLoad(c); render(); return true; }
  if(el.dataset.bCity){ const name=el.dataset.bCity; const c=countryByName(B.country); const x=bCities(S.bData).find(y=>y.name===name); B.cities=B.cities||[]; B.picks=B.picks||{};
    const i=B.cities.indexOf(name); if(i>=0){ B.cities.splice(i,1); if(x) delete B.picks[pickKey(x)]; } else { B.cities.push(name); if(x) B.picks[pickKey(x)]={name:x.name,lat:x.lat,lon:x.lon}; }
    S.bArea=B.cities.length?"__mine":""; bSave(); render(); return true; }
  if(el.dataset.calDay){ const d=el.dataset.calDay;
    if(!B.start||B.end||d<B.start){ B.start=d; B.end=""; } else B.end=d;
    bSave(); render(); return true; }
  if(el.dataset.calNav){ S.calView=calMonthAdd(S.calView||todayISO().slice(0,7),+el.dataset.calNav); render(); return true; }
  if(el.hasAttribute("data-cal-clear")){ B.start=""; B.end=""; bSave(); render(); return true; }
  if(el.dataset.bInt){ const a=B.interests=B.interests||[]; const k=el.dataset.bInt; const i=a.indexOf(k); if(i>=0) a.splice(i,1); else a.push(k); bSave(); render(); return true; }
  if(el.dataset.bFood){ B.food=el.dataset.bFood; bSave(); render(); return true; }
  if(el.dataset.bPace){ B.pace=el.dataset.bPace; bSave(); render(); return true; }
  if(el.dataset.bStep){ const n=+el.dataset.bStep; const c=countryByName(B.country); if(n>1&&(!c||!bDays(B))) return true; if(c&&n>1) bLoad(c); S.bStep=n; render(); window.scrollTo({top:0}); return true; }
  if(el.dataset.bTab){ S.bTab=el.dataset.bTab; render(); return true; }
  if(el.dataset.bArea!==undefined){ S.bArea=el.dataset.bArea; render(); return true; }
  if(el.dataset.bUnpick){ const k=el.dataset.bUnpick; if(B.picks) delete B.picks[k]; bSave(); if(S.bPlan){ S.bPlan.days.forEach(d=>{ d.stops=d.stops.filter(p=>p.k!==k); }); S.bPlan.sig=JSON.stringify([Object.keys(B.picks||{}).sort(),B.itinPick&&B.itinPick.title,B.start,B.end,B.pace]); } render(); return true; }
  if(el.dataset.bSuggest){ bSuggest(+el.dataset.bSuggest); return true; }
  if(el.dataset.bPick){ B.picks=B.picks||{}; const k=el.dataset.bPick; if(B.picks[k]) delete B.picks[k]; else B.picks[k]={name:el.dataset.bName,lat:+el.dataset.bLat,lon:+el.dataset.bLon}; bSave(); const y=window.scrollY; render(); window.scrollTo(0,y); return true; }
  if(el.dataset.bItin){ const title=el.dataset.bItin; S.bItin={title,busy:true}; render(); try{ S.bItin=await itineraryDetail(title); }catch(e){ S.bItin={title,error:"Couldn't load this route. Check your connection."}; } render(); const d=$("#itin-detail"); if(d) d.scrollIntoView({behavior:"smooth",block:"start"}); return true; }
  if(el.dataset.bScenic){ const D=S.bData; const x=D&&D.trips&&(D.trips.scenic||[]).find(y=>y.id===el.dataset.bScenic); if(!x) return true; S.bItin={title:x.t,busy:true}; render(); try{ S.bItin=await scenicDetail(x); }catch(e){ S.bItin={title:x.t,error:"Couldn't load this route. Check your connection."}; } render(); const d=$("#itin-detail"); if(d) d.scrollIntoView({behavior:"smooth",block:"start"}); return true; }
  if(el.hasAttribute("data-b-itin-close")){ S.bItin=null; render(); return true; }
  if(el.hasAttribute("data-b-itin-use")&&S.bItin&&S.bItin.stops){ if(B.itinPick&&B.itinPick.title===S.bItin.title){ B.itinPick=null; bSave(); render(); return true; }
    const c=countryByName(B.country); const inside=inCountry(S.bItin.stops,S.bData);
    if(!inside.length){ toast("None of this route's stops are in "+(c?c.name:"this country")+"."); return true; }
    B.itinPick={title:S.bItin.title,stops:inside}; bSave(); render();
    toast(inside.length<S.bItin.stops.length? `Using the ${inside.length} stops in ${c?c.name:"this country"} (the route has ${S.bItin.stops.length})` : `Using all ${inside.length} stops`); return true; }
  if(el.hasAttribute("data-b-retry")){ S.bData=null; render(); return true; }
  if(el.hasAttribute("data-b-create")){ createFromBuilder(); return true; }
  if(el.hasAttribute("data-open-builder")){ await countries(); if(S.b&&S.b.forTrip){ S.b=null; } S.bStep=1; S.screen="builder"; render(); window.scrollTo({top:0}); return true; }
  if(el.dataset.bFill){ const t=allTrips()[el.dataset.bFill]; if(!t) return true; await countries(); const c=countryByName(t.region||"");
    S.b={country:c?c.name:"",title:t.title,start:t.start,end:t.end,who:"",style:"famous",picks:{},interests:[],food:t.food||"any",pace:t.pace||"balanced",road:false,forTrip:t.id}; bSave(); S.bPlan=null; S.bTab=null; S.bArea="";
    S.bStep=c?2:1; if(c) bLoad(c); S.screen="builder"; render(); window.scrollTo({top:0}); return true; }
  return false;
}
function builderInput(el){
  if(el.dataset&&el.dataset.bMove!==undefined&&S.bPlan){ const from=+el.dataset.from, to=+el.value, k=el.dataset.bMove; const d=S.bPlan.days; const i=d[from].stops.findIndex(p=>p.k===k); if(i>=0){ const [p]=d[from].stops.splice(i,1); d[to].stops.push(p); } render(); return true; }
  if(el.id==="b-road"){ const B0=bState(); B0.road=el.checked; if(!el.checked){ B0.itinPick=null; S.bItin=null; } bSave(); render(); return true; }
  const B=bState(); const map={"b-country":"country","b-title":"title","b-start":"start","b-end":"end","b-who":"who"}; const f=map[el.id]; if(!f) return false;
  B[f]=el.value; if(f==="country"){ B.picks={}; B.cities=[]; B.itinPick=null; S.bItin=null; S.bArea=""; const c=countryByName(el.value); if(c) bLoad(c); } bSave();
  if(f==="country"||f==="start"||f==="end"){ const c=countryByName(B.country); if(f!=="country"||c||!el.value) render(); }
  return true;
}

/* ---------- discover inside an existing trip (Explore tab) ---------- */
function exploreDiscover(t){
  const c=countryByName(t.region||""); if(!c) return COUNTRIES? `<div class="card" style="margin-top:14px"><h3>Discover more</h3><p class="small" style="margin:0">Set the trip's country to get highlights, lesser-known places and road trips: add a place in that country above, or plan with the trip builder.</p></div>` : "";
  const D=S.bData&&S.bData.q===c.q? S.bData : null; const mode=S.discMode||"famous";
  if(!D){ return `<div class="card" style="margin-top:14px"><div class="spread"><div><h3>Discover ${esc(c.name)}</h3><p class="small" style="margin:0">Well-known highlights, off-the-beaten-path places, famous road trips and how to get around.</p></div><button class="btn primary" data-disc-load ${navigator.onLine?"":"disabled"}>Show ideas</button></div></div>`; }
  if(D.busy) return `<div class="empty" style="margin-top:14px">Finding places in ${esc(c.name)}…</div>`;
  const list=mode==="road"? [] : suggestionList({style:mode},D).filter(x=>x.lat!=null&&!onTrip(t,x));
  const planned=(t.days||[]).some(d=>dayRoute(t,d).length);
  if(planned){ const far=x=>{ const b=bestDay(t,x); return !b||b.ins.extra>250? 1 : 0; }; list.forEach((x,i)=>{ x._o=far(x)*1000+i; }); list.sort((a,b)=>a._o-b._o); }
  const fitTxt=x=>{ if(!planned) return ""; const b=bestDay(t,x); if(!b) return ""; return b.ins.extra<2? `On your way on ${fmtDay(b.d.date,true)}` : b.ins.extra>250? `Far from your route` : `Nearest ${fmtDay(b.d.date,true)} · <span class="mono">+${esc(fmtMin(driveMin(b.ins.extra)))}</span>`; };
  return `<div class="section-head"><h2>${planned?"More of ":"Discover "}${esc(c.name)}</h2><div class="seg" role="group">${[["famous","Highlights"],["offbeat","Off-beat"],["road","Road trips"]].map(([k,l])=>`<button data-disc-mode="${k}" aria-pressed="${mode===k}">${l}</button>`).join("")}</div></div>
   ${mode==="road"? ((D.trips&&(D.trips.road.length||(D.trips.scenic||[]).length))? `<div class="grid cols-2">${D.trips.road.map(x=>`<div class="card"><div class="spread"><h3>${esc(x.t)}</h3><span class="pill s-optional">Road trip</span></div><p class="small">${esc(x.d)}</p>${srcLink("Read the route on Wikivoyage","https://en.wikivoyage.org/wiki/"+encodeURIComponent(x.t))}</div>`).join("")}${(D.trips.scenic||[]).slice(0,8).map(x=>`<div class="card"><div class="spread"><h3>${esc(x.t)}</h3><span class="pill s-optional">Scenic route</span></div><p class="small">${esc(x.d)}</p>${srcLink("Read on Wikipedia","https://en.wikipedia.org/wiki/"+encodeURIComponent(x.wp))}</div>`).join("")}</div>` : `<div class="empty">No well-known road trips recorded for ${esc(c.name)} yet.</div>`)
     : `${planned?`<p class="small muted" style="margin:-4px 0 8px">The country's best-known places, with how far each is from your plan. Ideas that fit each day are in the days above.</p>`:""}<div class="hscroll">${list.slice(0,24).map(x=>`<div class="sug">${x.img?`<img loading="lazy" alt="" src="${esc(thumb(x.img,360))}" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'noimg'}))">`:noImg(x)}<div class="sug-b"><span class="eyebrow">${esc(x.kind||"")}</span><strong>${esc(x.name)}</strong>${x.desc&&x.desc.toLowerCase()!==(x.kind||"").toLowerCase()?`<span class="small muted clamp2">${esc(x.desc)}</span>`:""}${planned?`<span class="small">${fitTxt(x)}</span>`:""}${reviewLinks(t,x)}<div class="row" style="margin-top:6px"><button class="btn sm" data-disc-add data-b-name="${esc(x.name)}" data-b-lat="${x.lat}" data-b-lon="${x.lon}">${planned&&(bestDay(t,x)||{ins:{extra:999}}).ins.extra<=250?"Add to best day":"Add to trip"}</button></div></div></div>`).join("")}</div>`}
   ${D.guide&&D.guide.getAround&&!t.guide?`<details class="card guide" style="margin-top:12px"><summary>Getting around ${esc(c.name)}</summary>${D.guide.getAround}<p class="small muted">From Wikivoyage (CC BY-SA). <button class="linkbtn" data-disc-save-guide>Save to this trip for offline</button></p></details>`:""}`;
}
async function discoverClick(el){
  const t=trip(); if(!t) return false;
  if(el.hasAttribute("data-disc-load")){ await countries(); const c=countryByName(t.region); if(c) bLoad(c); return true; }
  if(el.dataset.discMode){ S.discMode=el.dataset.discMode; render(); return true; }
  if(el.hasAttribute("data-disc-add")){ const name=el.dataset.bName, key=newPlaceKey(t,name);
    t.places[key]={name,lat:+el.dataset.bLat,lon:+el.dataset.bLon,area:t.region,added:true};
    const b=bestDay(t,t.places[key]); let msg="Added "+name;
    if(b&&b.ins.extra<=250){ insertIntoDay(t,b.d,key,name); msg=`Added ${name} to ${fmtDay(b.d.date,true)}`+(b.ins.extra>=2?` (+${fmtMin(driveMin(b.ins.extra))} drive)`:""); }
    else if(b) msg=`Added ${name}. It's far from your route, so it isn't on a day yet.`;
    persistTrip(t); toast(msg); const y=window.scrollY; render(); window.scrollTo(0,y); ensureWx(t,true); return true; }
  if(el.hasAttribute("data-disc-save-guide")){ const c=countryByName(t.region); const D=S.bData; if(c&&D&&D.guide){ t.guide={title:"Getting around "+c.name,html:D.guide.getAround,source:"https://en.wikivoyage.org/wiki/"+encodeURIComponent(c.wv)}; persistTrip(t); render(); toast("Saved to the trip"); } return true; }
  return false;
}
function bestDay(t,x){ let best=null; (t.days||[]).forEach(d=>{ const ins=bestInsert(t,d,x); if(ins&&(!best||ins.extra<best.ins.extra)) best={d,ins}; }); return best; }
function guideBlock(t){
  if(!t.guide||!t.guide.html) return "";
  return `<div class="section-head"><h2>${esc(t.guide.title||"Getting around")}</h2></div><details class="card guide"><summary>Read the guide (saved for offline)</summary>${safeHTML(t.guide.html)}<p class="small muted">From Wikivoyage (CC BY-SA). ${t.guide.source?srcLink("Full guide",t.guide.source):""}</p></details>`;
}

/* ---------- local know-how: getting around each city, and the dishes to try ----------
   Three layers, best first:
   1. The trip file's own "getaround" and "dishes" (written by you or your AI assistant).
   2. Wikivoyage for every town you sleep in: "Get in" (from the airport), "Get around", and the
      restaurants its writers list under "Eat", matched to dishes they mention.
   3. Wikidata's best-known dishes, sweets and drinks of the country, pre-built in data/dishes.json.
   Plus OpenStreetMap places named after a dish. All free; everything fetched is kept on the device. */
function normGetaround(g){
  if(g&&!Array.isArray(g)&&typeof g==="object") g=Object.entries(g).map(([city,v])=>Object.assign({city},v));
  if(!Array.isArray(g)) return [];
  const list=v=>(Array.isArray(v)?v:v?[v]:[]).map(x=>typeof x==="string"?x.trim():x).filter(Boolean);
  return g.filter(x=>x&&typeof x==="object"&&x.city).map(x=>({city:String(x.city),
    lat:isFinite(+x.lat)&&x.lat!=null&&x.lat!==""?+x.lat:null, lon:isFinite(+x.lon)&&x.lon!=null&&x.lon!==""?+x.lon:null,
    fromAirport:list(x.fromAirport).map(a=>typeof a==="string"?{how:a}:a).filter(a=>a&&a.how),
    pass:x.pass&&typeof x.pass==="object"&&x.pass.name?x.pass:(typeof x.pass==="string"&&x.pass?{name:x.pass}:null),
    apps:list(x.apps).map(String), tips:list(x.tips).map(String), avoid:list(x.avoid).map(String)}));
}
function normDishes(d){
  if(!Array.isArray(d)) return [];
  return d.filter(x=>x&&typeof x==="object"&&x.name).map(x=>({name:String(x.name),what:String(x.what||x.desc||""),veg:typeof x.veg==="boolean"?x.veg:null,
    kind:/^(dish|sweet|drink|cheese)$/.test(x.kind)?x.kind:"", city:String(x.city||""),
    where:(Array.isArray(x.where)?x.where:[]).filter(w=>w&&w.name).map(w=>({name:String(w.name),lat:isFinite(+w.lat)&&w.lat!=null?+w.lat:null,lon:isFinite(+w.lon)&&w.lon!=null?+w.lon:null,why:String(w.why||""),price:String(w.price||""),url:/^https?:\/\//.test(w.url||"")?w.url:""})).slice(0,5)}));
}
const LOC={cities:{}, guides:{}, dishes:{}, osm:{}, started:{}};
function localStore(k,v){ const key="ts.loc."+k; if(v===undefined){ const x=loadJSON(key); return x? x : null; } saveJSON(key,{at:Date.now(),v}); return {at:Date.now(),v}; }
const fresh=(x,days)=>x&&Date.now()-x.at<days*864e5;
const stripName=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();

/* Which town each stay is in: the nearest Wikivoyage destination, preferring the bigger article when
   two are close (a hotel in Ribeira is "Porto", not "Vila Nova de Gaia" across the river). */
async function cityAt(p){
  const ck="city."+p.lat.toFixed(2)+","+p.lon.toFixed(2), hit=localStore(ck); if(hit) return hit.v;
  if(!navigator.onLine) return null;
  const g=await wvGet({action:"query",list:"geosearch",gscoord:p.lat+"|"+p.lon,gsradius:"10000",gslimit:"12"});
  let rows=((g.query&&g.query.geosearch)||[]).filter(r=>!/airport|national park|\(disambiguation\)/i.test(r.title));
  rows.forEach(r=>{ r.title=r.title.split("/")[0]; });
  if(!rows.length){ localStore(ck,{page:null}); return {page:null}; }
  const near=rows[0].dist, close=rows.filter(r=>r.dist<=Math.max(5000,near*3));
  let pick=close[0];
  if(close.length>1){ try{ const inf=await wvGet({action:"query",prop:"info",titles:[...new Set(close.map(r=>r.title))].join("|"),redirects:"1"});
    const len={}; (inf.query.pages||[]).forEach(x=>{ len[x.title]=x.length||0; }); pick=close.slice().sort((a,b)=>(len[b.title]||0)-(len[a.title]||0))[0]; }catch(e){} }
  const v={page:pick.title,lat:pick.lat,lon:pick.lon}; localStore(ck,v); return v;
}
/* The towns of a trip: those named in "getaround", then the town of every stay. */
function tripCities(t){
  const out=[]; const near=(a,b)=>a.lat!=null&&b.lat!=null&&kmBetween(a,b)<12;
  const add=c=>{ const same=out.find(o=>stripName(o.name)===stripName(c.name)||(o.page&&o.page===c.page)||near(o,c));
    if(same){ ["ga","page","lat","lon"].forEach(k=>{ if(same[k]==null&&c[k]!=null) same[k]=c[k]; }); same.stays=[...new Set([...(same.stays||[]),...(c.stays||[])])]; return; } out.push(c); };
  (t.getaround||[]).forEach(g=>add({name:g.city,lat:g.lat,lon:g.lon,ga:g,page:null,stays:[]}));
  (t.stays||[]).forEach(s=>{ const p=t.places[s.place]; if(!p) return; const c=LOC.cities[p.lat.toFixed(2)+","+p.lon.toFixed(2)];
    if(c&&c.page) add({name:c.page,page:c.page,lat:c.lat,lon:c.lon,stays:[s.id],ga:null});
    else if(c) add({name:(p.area||"").split(",")[0]||p.name,lat:p.lat,lon:p.lon,stays:[s.id],ga:null}); });
  // a getaround city with no coordinates borrows its stay's
  out.forEach(c=>{ if(c.lat==null&&c.stays.length){ const s=(t.stays||[]).find(x=>x.id===c.stays[0]); const p=s&&t.places[s.place]; if(p){ c.lat=p.lat; c.lon=p.lon; } } });
  out.forEach(c=>{ c.key=stripName(c.page||c.name); });
  return out;
}
/* One town's Wikivoyage guide: arriving by air, getting around, and its "Eat" listings
   (from its district articles too, for big cities). Kept for 30 days, and for ever without signal. */
async function cityGuide(page){
  const ck="cg."+page, hit=localStore(ck); if(fresh(hit,30)||(hit&&!navigator.onLine)) return hit.v;
  const d=await wvGet({action:"parse",page,prop:"sections|wikitext",redirects:"1"});
  const secs=(d.parse&&d.parse.sections)||[], wt=(d.parse&&d.parse.wikitext)||"";
  const html=async s=>{ if(!s) return ""; try{ const h=await wvGet({action:"parse",page,section:s.index,prop:"text",disableeditsection:"1",redirects:"1"}); return safeHTML(h.parse.text); }catch(e){ return ""; } };
  const gi=secs.findIndex(s=>/^get in$/i.test(s.line)); let air=null;
  if(gi>=0){ for(let i=gi+1;i<secs.length&&+secs[i].level>+secs[gi].level;i++) if(/plane|air/i.test(secs[i].line)){ air=secs[i]; break; } }
  const ga=secs.find(s=>/^get around$/i.test(s.line));
  const [getin,around]=await Promise.all([html(air||(gi>=0?secs[gi]:null)),html(ga)]);
  let eats=eatListings(wt,page);
  if(eats.length<6){ // big cities keep their restaurants in district articles
    const re=new RegExp("\\[\\[("+page.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"/[^|\\]#]+)","g"); const ds=[...new Set([...wt.matchAll(re)].map(m=>m[1]))].slice(0,8);
    for(const p of ds){ try{ const x=await wvGet({action:"parse",page:p,prop:"wikitext",redirects:"1"}); eats=eats.concat(eatListings((x.parse&&x.parse.wikitext)||"",p)); }catch(e){} } }
  const v={page,getin,around,eats:eats.slice(0,250)};
  localStore(ck,v); return v;
}
function eatListings(wt,page){
  const out=[]; const re=/\{\{\s*(eat|drink|listing)\b([^{}]|\{\{[^{}]*\}\})*\}\}/gi; let m;
  while((m=re.exec(wt))){ const P=wtParams(m[0]); const type=m[1].toLowerCase();
    if(type==="listing"&&!/^(eat|drink)$/i.test(P.type||"")) continue;
    const name=wtClean(P.name||""); if(!name) continue; const la=parseFloat(P.lat), lo=parseFloat(P.long);
    out.push({name:name.slice(0,70),lat:isFinite(la)?la:null,lon:isFinite(lo)?lo:null,price:wtClean(P.price||"").slice(0,60),
      text:wtClean([P.alt,P.content||P.description].filter(Boolean).join(". ")).slice(0,400),url:/^https?:\/\//.test(P.url||"")?P.url:"",page}); }
  return out;
}
/* The country's famous dishes. Pre-built (tools/build-dishes.py) so it's instant; asked live from
   Wikidata for a country the file doesn't have yet. */
let DISHDATA=null;
async function countryDishes(c){
  if(!DISHDATA){ try{ DISHDATA=await (await fetch("data/dishes.json")).json(); }catch(e){ DISHDATA={}; } }
  if(DISHDATA[c.q]) return DISHDATA[c.q];
  const hit=localStore("dishes."+c.q); if(fresh(hit,30)||(hit&&!navigator.onLine)) return hit.v;
  if(!navigator.onLine) return [];
  const top=await withTimeout(sparql(`SELECT ?item ?links (GROUP_CONCAT(DISTINCT ?root;separator=" ") AS ?roots) WHERE { VALUES ?root { wd:Q746549 wd:Q2095 wd:Q40050 } ?k wdt:P279* ?root. ?item wdt:P31|wdt:P279 ?k. ?item wdt:P495 wd:${c.q}; wikibase:sitelinks ?links. FILTER(?links >= 4) } GROUP BY ?item ?links ORDER BY DESC(?links) LIMIT 60`),58000);
  if(!top.length){ localStore("dishes."+c.q,[]); return []; }
  const base={}; top.forEach(b=>{ base[b.item.value.split("/").pop()]={links:+b.links.value,roots:b.roots.value}; });
  const rows=await withTimeout(sparql(`SELECT ?item ?l ?d ?img (GROUP_CONCAT(DISTINCT ?il;separator=", ") AS ?ings) (COUNT(DISTINCT ?oc) AS ?n) (SAMPLE(?rl) AS ?reg) (SAMPLE(?tx) AS ?taxon) WHERE {
    VALUES ?item { ${Object.keys(base).map(x=>"wd:"+x).join(" ")} } ?item rdfs:label ?l FILTER(lang(?l)="en")
    OPTIONAL{ ?item wdt:P495 ?oc } OPTIONAL{ ?item schema:description ?d FILTER(lang(?d)="en") } OPTIONAL{ ?item wdt:P18 ?img }
    OPTIONAL{ ?item wdt:P527|wdt:P186 ?ing. ?ing rdfs:label ?il FILTER(lang(?il)="en") }
    OPTIONAL{ ?item wdt:P2341 ?r. ?r rdfs:label ?rl FILTER(lang(?rl)="en") } OPTIONAL{ ?item wdt:P31 ?tx FILTER(?tx = wd:Q16521) } } GROUP BY ?item ?l ?d ?img`),30000);
  const skip=/\b(diet|flour|breed|cultivar|species|genus|brand|company|restaurant|chain|ingredient|additive|cuisine|preserve|condiment)\b/i;
  const v=rows.filter(b=>!b.taxon&&!/^Q\d+$/.test(b.l.value)&&!skip.test(b.l.value+" "+(b.d?b.d.value:""))).map(b=>{ const id=b.item.value.split("/").pop(), d=b.d?b.d.value:"", r=base[id].roots;
      const kind=r.includes("Q40050")&&!r.includes("Q746549")?"drink":/dessert|sweet|cake|pastry|confection|pudding|biscuit|cookie|candy|tart/i.test(d)?"sweet":/cheese/i.test(b.l.value+" "+d)?"cheese":"dish";
      const x={id,n:b.l.value,d:d.slice(0,140),k:kind,s:Math.round(base[id].links/(1+.6*(Math.max(1,+b.n.value)-1))*10)/10};
      if(b.img) x.img=decodeURIComponent(b.img.value.split("/").pop()); if(b.ings&&b.ings.value) x.ing=b.ings.value.slice(0,160); if(b.reg) x.reg=b.reg.value; return x; })
    .sort((a,b)=>b.s-a.s).slice(0,30);
  localStore("dishes."+c.q,v); return v;
}
/* OpenStreetMap places named after, or tagged with, one of the dishes: "Casa da Francesinha" and the like. */
async function osmDishPlaces(city,names){
  const ck="osmdish."+city.key, hit=localStore(ck); if(fresh(hit,14)||(hit&&!navigator.onLine)) return hit.v;
  if(!navigator.onLine||city.lat==null) return [];
  const words=[...new Set(names.map(stripName).filter(n=>n.length>=4))].slice(0,25); if(!words.length) return [];
  // OSM names keep their accents: match each letter with or without one
  const acc={a:"[aàáâãäå]",e:"[eèéêë]",i:"[iìíîï]",o:"[oòóôõö]",u:"[uùúûü]",c:"[cç]",n:"[nñ]"};
  const rx=words.map(w=>w.split("").map(ch=>acc[ch]||(ch===" "?"[ -]":ch)).join("")).join("|");
  const q=`[out:json][timeout:25];nwr["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream|food_court)$"]["name"~"${rx}",i](around:7000,${city.lat},${city.lon});out center tags 80;`;
  const j=await overpass(q);
  const v=(j.elements||[]).map(e=>{ const g=e.tags||{}; const lat=e.lat!=null?e.lat:e.center&&e.center.lat, lon=e.lon!=null?e.lon:e.center&&e.center.lon;
    return {name:g["name:en"]||g.name,lat,lon,cuisine:(g.cuisine||"").replace(/_/g," ").replace(/;/g,", "),url:g.website||g["contact:website"]||""}; }).filter(x=>x.name&&x.lat!=null);
  localStore(ck,v); return v;
}

/* Load what a trip needs, once per session; each piece repaints when it lands. */
async function ensureLocal(t){
  if(!t||LOC.started[t.id]) return; LOC.started[t.id]=true;
  // towns of the stays
  for(const s of t.stays||[]){ const p=t.places[s.place]; if(!p||!isFinite(p.lat)) continue; const k=p.lat.toFixed(2)+","+p.lon.toFixed(2);
    if(LOC.cities[k]) continue; try{ LOC.cities[k]=await cityAt(p)||{page:null}; }catch(e){ LOC.cities[k]={page:null}; } }
  render();
  // the country's dishes
  await countries(); const c=countryByName(t.region||"");
  if(c&&!LOC.dishes[c.q]){ LOC.dishes[c.q]={busy:true}; render();
    try{ LOC.dishes[c.q]={items:await countryDishes(c)}; }catch(e){ LOC.dishes[c.q]={error:"Couldn't reach Wikidata just now."}; } render(); }
  // each town's guide
  for(const city of tripCities(t)){ if(!city.page||LOC.guides[city.page]) continue; LOC.guides[city.page]={busy:true}; render();
    try{ LOC.guides[city.page]=await cityGuide(city.page); }catch(e){ LOC.guides[city.page]={error:"Couldn't reach Wikivoyage just now."}; } render(); }
}
function retryLocal(t){ LOC.started[t.id]=false; Object.keys(LOC.guides).forEach(k=>{ if(LOC.guides[k].error) delete LOC.guides[k]; }); Object.keys(LOC.dishes).forEach(k=>{ if(LOC.dishes[k].error) delete LOC.dishes[k]; }); ensureLocal(t); }

/* ---- Apps to install (Overview) ----
   Built-in picks per country (data/apps.json, e.g. Iceland's parking apps) plus any "apps" the trip
   file lists: [{name, kind, what, ios, android, web}]. Only https links are shown. */
let APPS=null, APPS_LOADING=false;
function loadApps(){ if(APPS||APPS_LOADING) return; APPS_LOADING=true;
  Promise.all([fetch("data/apps.json").then(r=>r.json()).catch(()=>({})), countries()]).then(([j])=>{ APPS=j||{}; render(); }); }
function safeUrl(u){ return /^https:\/\//i.test(String(u||""))? String(u) : ""; }
function tripApps(t){
  if(!APPS){ loadApps(); }
  const c=countryByName(t.region), out=[], seen={};
  const add=a=>{ if(!a||!a.name) return; const k=String(a.name).toLowerCase(); const x={name:String(a.name),kind:String(a.kind||""),what:String(a.what||""),ios:safeUrl(a.ios),android:safeUrl(a.android),web:safeUrl(a.web||a.url)};
    if(seen[k]!=null) out[seen[k]]=Object.assign(out[seen[k]],Object.fromEntries(Object.entries(x).filter(([,v])=>v))); else { seen[k]=out.length; out.push(x); } };
  ((APPS&&c&&APPS[c.iso])||[]).forEach(add);
  (Array.isArray(t.apps)?t.apps:[]).forEach(add);
  return out;
}
function appsBlock(t){
  const list=tripApps(t); if(!list.length) return "";
  return `<div class="section-head"><h2>Apps to install</h2><span class="small muted">Set them up at home, with your card, before you need them</span></div>
    <div class="grid cols-2">${list.map(a=>`<div class="card app-card">
      <div class="spread"><h3>${esc(a.name)}</h3>${a.kind?`<span class="small muted">${esc(a.kind)}</span>`:""}</div>
      ${a.what?`<p class="small" style="margin:4px 0 10px">${esc(a.what)}</p>`:""}
      <div class="row">${a.ios?`<a class="btn sm" href="${esc(a.ios)}" target="_blank" rel="noopener">App Store</a>`:""}${a.android?`<a class="btn sm" href="${esc(a.android)}" target="_blank" rel="noopener">Google Play</a>`:""}${a.web?`<a class="btn sm" href="${esc(a.web)}" target="_blank" rel="noopener">Website</a>`:""}</div>
    </div>`).join("")}</div>`;
}

/* ---- Getting around (Overview) ---- */
const MODE_ICON={metro:"🚇",subway:"🚇",train:"🚆",rail:"🚆",tram:"🚋",bus:"🚌",taxi:"🚕",uber:"🚕",ride:"🚕",walk:"🚶",ferry:"⛴️",boat:"⛴️",car:"🚗",drive:"🚗",bike:"🚲",shuttle:"🚐",flight:"✈️"};
function modeIcon(m){ const k=Object.keys(MODE_ICON).find(x=>new RegExp("\\b"+x,"i").test(m||"")); return k?MODE_ICON[k]:"➜"; }
function gmapsTransit(p,mode){ return "https://www.google.com/maps/dir/?api=1&travelmode="+(mode||"transit")+"&destination="+encodeURIComponent(p.lat+","+p.lon); }
function getAroundBlock(t){
  const cities=tripCities(t), stays=t.stays||[];
  if(!cities.length) return guideBlock(t);
  const card=c=>{ const g=c.ga, W=c.page&&LOC.guides[c.page];
    const stay=stays.find(s=>c.stays.includes(s.id)), sp=stay&&t.places[stay.place];
    const n=c.stays.reduce((a,id)=>{ const s=stays.find(x=>x.id===id); return a+(s&&nights(s.checkIn,s.checkOut)||0); },0);
    const li=a=>`<li><span class="mode" aria-hidden="true">${modeIcon(a.mode||a.how)}</span><span>${esc(a.how)}${a.mins||a.cost?`<span class="small muted"> · ${esc([a.mins?a.mins+" min":"",a.cost||""].filter(Boolean).join(" · "))}</span>`:""}</span></li>`;
    return `<div class="card ga">
      <div class="spread"><h3>${esc(c.name)}</h3>${n?`<span class="small muted">${n} night${n===1?"":"s"}</span>`:""}</div>
      ${g&&g.fromAirport.length?`<h4>Arriving</h4><ul class="ga-list">${g.fromAirport.map(li).join("")}</ul>`:""}
      ${g&&g.pass?`<h4>Ticket or pass</h4><p class="small" style="margin:0"><strong>${esc(g.pass.name)}</strong>${g.pass.where?` · ${esc(g.pass.where)}`:""}${g.pass.tip?`<br>${esc(g.pass.tip)}`:""}</p>`:""}
      ${g&&g.apps.length?`<h4>Apps that work here</h4><div class="chips">${g.apps.map(a=>`<span class="chip">${esc(a)}</span>`).join("")}</div>`:""}
      ${g&&g.tips.length?`<h4>Tips</h4><ul class="small ga-tips">${g.tips.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}
      ${g&&g.avoid.length?`<h4>Avoid</h4><ul class="small ga-tips ga-avoid">${g.avoid.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}
      ${!g?`<p class="small muted" style="margin:4px 0 0">Ask your AI assistant for this town's airport transfer, passes and tips: the Copy prompt on the home page now asks for them.</p>`:""}
      ${W&&W.busy?`<p class="small muted">Getting the Wikivoyage guide…</p>`:W&&W.error?`<p class="small" style="color:var(--bad)">${esc(W.error)} <button class="linkbtn" data-local-retry>Try again</button></p>`:""}
      ${W&&W.getin?`<details class="guide"><summary>Arriving: the Wikivoyage guide</summary>${W.getin}</details>`:""}
      ${W&&W.around?`<details class="guide"><summary>Getting around ${esc(c.name)}: the Wikivoyage guide</summary>${W.around}</details>`:""}
      <div class="row" style="margin-top:10px">${sp?`<a class="btn sm" href="${gmapsTransit(sp)}" target="_blank" rel="noopener">${ICON.map} Public transport to ${esc(stay.name)}</a>`:""}${c.page?srcLink("Wikivoyage","https://en.wikivoyage.org/wiki/"+encodeURIComponent(c.page)):""}</div>
    </div>`; };
  const anyWv=cities.some(c=>c.page&&LOC.guides[c.page]&&(LOC.guides[c.page].getin||LOC.guides[c.page].around));
  return `<div class="section-head"><h2>Getting around</h2><span class="small muted">For each place you stay · saved for offline</span></div>
    <div class="grid cols-2">${cities.map(card).join("")}</div>
    ${anyWv?`<p class="small muted" style="margin:6px 0 0">Guides from Wikivoyage (CC BY-SA), written by travellers. Check fares and times locally.</p>`:""}
    ${guideBlock(t)}`;
}
/* "Then: walk 10 min" on the timeline gets a directions link in the right mode */
function legHref(t,day,i){
  const s=day.steps[i], next=day.steps.slice(i+1).find(x=>t.places[x.place]&&x.place!==s.place); if(!s.next||!next) return "";
  const m=/walk|on foot/i.test(s.next)?"walking":/metro|subway|tube|underground|bus|tram|train|rail|transit|ferry|funicular/i.test(s.next)?"transit":/drive|car|taxi|uber|bolt|cab/i.test(s.next)?"driving":"";
  if(!m) return ""; const a=t.places[s.place], b=t.places[next.place];
  return "https://www.google.com/maps/dir/?api=1&travelmode="+m+(a?"&origin="+encodeURIComponent(a.lat+","+a.lon):"")+"&destination="+encodeURIComponent(b.lat+","+b.lon);
}

/* ---- Eat like a local (Explore) ---- */
const MEAT=/\b(pork|beef|chicken|lamb|mutton|goat|meat|ham|bacon|sausages?|chorizo|salami|fish|cod|tuna|salmon|sardines?|shrimps?|prawns?|octopus|squid|clams?|mussels?|oysters?|crab|lobster|seafood|anchov\w*|tripe|blood|duck|turkey|veal|steak|gelatin|lard|bacalhau|eel|liver|offal|gadus|veal|venison|horse)\b/i;
function dishVeg(x){ if(typeof x.veg==="boolean") return x.veg; if(x.kind==="drink") return null; return MEAT.test([x.name,x.what,x.ing].join(" "))? false : null; }
function triedSet(t){ return new Set(loadJSON("ts.tried."+t.id)||[]); }
/* All dishes for the trip: the trip file's own first, then the country's best known. */
function tripDishes(t){
  const c=countryByName(t.region||""), D=c&&LOC.dishes[c.q]; const out=[];
  const same=(a,b)=>{ const x=stripName(a), y=stripName(b); return x===y||(x.length>5&&y.includes(x))||(y.length>5&&x.includes(y)); };
  (t.dishes||[]).forEach(d=>out.push(Object.assign({},d,{src:"trip"})));
  ((D&&D.items)||[]).forEach(w=>{ const mine=out.find(o=>same(o.name,w.n)); if(mine){ if(!mine.img&&w.img) mine.img=w.img; if(!mine.ing&&w.ing) mine.ing=w.ing; if(!mine.kind) mine.kind=w.k; if(!mine.what) mine.what=w.d; return; }
    out.push({name:w.n.charAt(0).toUpperCase()+w.n.slice(1),what:w.d?w.d.charAt(0).toUpperCase()+w.d.slice(1):"",img:w.img||"",ing:w.ing||"",kind:w.k,region:w.reg||"",ll:w.ll||null,veg:null,where:[],src:"wikidata",score:w.s}); });
  out.forEach(x=>{ x.kind=x.kind||"dish"; x.v=dishVeg(x); x.key=stripName(x.name); });
  return out;
}
function commonsThumb(file,w){ return file? "https://commons.wikimedia.org/wiki/Special:FilePath/"+encodeURIComponent(file.replace(/ /g,"_"))+"?width="+(w||360) : ""; }
// the closest planned stop to a restaurant, so a suggestion says when it fits
function nearestStop(t,x){
  if(x.lat==null) return null; let best=null;
  (t.days||[]).forEach(d=>d.steps.forEach(s=>{ const p=t.places[s.place]; if(!p||p.waypoint) return; const km=kmBetween(p,x); if(!best||km<best.km) best={km,d,p}; }));
  (t.stays||[]).forEach(s=>{ const p=t.places[s.place]; if(!p) return; const km=kmBetween(p,x); if(!best||km<best.km-.05) best={km,p,stay:s}; });
  return best;
}
function fitLine(t,x){ const b=nearestStop(t,x); if(!b||b.km>25) return "";
  const walk=Math.round(b.km*1.3/4.8*60), how=walk<=25?`${Math.max(1,walk)} min walk`:`${fmtMin(driveMin(b.km))} by road`;
  return b.stay? `${how} from ${b.stay.name}` : `${how} from ${b.p.name} on ${fmtDay(b.d.date,true)}`; }
/* Where to try one dish in one town, best source first. */
function whereToTry(t,dish,city){
  const out=[]; const inCity=x=>!city||x.lat==null||city.lat==null||kmBetween(x,city)<30;
  (dish.where||[]).filter(inCity).forEach(w=>out.push(Object.assign({},w,{src:"Your trip file"})));
  const W=city&&city.page&&LOC.guides[city.page];
  if(W&&W.eats){ const k=dish.key; const rx=new RegExp("\\b"+k.replace(/ /g,"\\s+")+"\\b");
    W.eats.filter(e=>rx.test(stripName(e.name+" "+e.text))).forEach(e=>{ if(!out.some(o=>stripName(o.name)===stripName(e.name)))
      out.push({name:e.name,lat:e.lat,lon:e.lon,why:quoteAround(e.text,dish.name),price:e.price,url:e.url,src:"Wikivoyage"}); }); }
  const O=city&&LOC.osm[city.key];
  if(O&&O.items){ const k=dish.key; O.items.filter(o=>stripName(o.name+" "+o.cuisine).includes(k)).forEach(o=>{ if(!out.some(x=>stripName(x.name)===stripName(o.name)))
      out.push({name:o.name,lat:o.lat,lon:o.lon,why:o.cuisine?o.cuisine.charAt(0).toUpperCase()+o.cuisine.slice(1):"",url:o.url,src:"OpenStreetMap"}); }); }
  return out.slice(0,4);
}
// the sentence of a listing that mentions the dish, so "why" reads like a recommendation
function quoteAround(text,name){ const k=stripName(name); const ss=String(text||"").split(/(?<=[.!?])\s+/); const s=ss.find(x=>stripName(x).includes(k))||ss[0]||""; return s.length>180? s.slice(0,177)+"…" : s; }
function foodBlock(t){
  const c=countryByName(t.region||""), D=c&&LOC.dishes[c.q]; const cities=tripCities(t);
  const all=tripDishes(t); const tried=triedSet(t);
  if(!c&&!all.length) return "";
  if(!S.foodCity||!cities.some(x=>x.key===S.foodCity)) S.foodCity=cities[0]?cities[0].key:"";
  const city=cities.find(x=>x.key===S.foodCity)||null;
  if(city&&!LOC.osm[city.key]&&navigator.onLine&&all.length&&city.lat!=null){ LOC.osm[city.key]={busy:true};
    osmDishPlaces(city,all.slice(0,25).map(x=>x.name)).then(v=>{ LOC.osm[city.key]={items:v}; render(); }).catch(()=>{ LOC.osm[city.key]={items:[]}; }); }
  const vegTrip=t.food==="vegetarian"||t.food==="vegan"; const kind=S.foodKind||"all"; const vegOnly=S.foodVeg==null? vegTrip : S.foodVeg;
  // the trip file's dishes for this town first, then those it doesn't tie to a town, then the country's
  let list=all.filter(x=>kind==="all"||x.kind===kind||(kind==="dish"&&x.kind==="cheese")).filter(x=>!vegOnly||x.v!==false);
  list.forEach(x=>{ x.w=whereToTry(t,x,city);
    x.rank=(x.src==="trip"?(!x.city||!city||stripName(x.city)===city.key||stripName(x.city)===stripName(city.name)?0:2):1)*1000-(x.score||0)-(x.w.length?50:0)+(x.kind==="drink"?20:x.kind==="cheese"?10:0)
      -(x.ll&&city&&city.lat!=null&&kmBetween({lat:x.ll[0],lon:x.ll[1]},city)<80?40:0); });
  list.sort((a,b)=>a.rank-b.rank);
  const total=list.length; if(!S.foodAll) list=list.slice(0,9);
  const counts={all:all.length}; all.forEach(x=>{ const k=x.kind==="cheese"?"dish":x.kind; counts[k]=(counts[k]||0)+1; });
  const triedN=all.filter(x=>tried.has(x.key)).length;
  const card=x=>{ const w=x.w, on=tried.has(x.key), img=x.img?commonsThumb(x.img,360):"";
    const veg=x.v===true?`<span class="diet full">Vegetarian</span>`:x.v===false?`<span class="diet meat">Meat or fish</span>`:"";
    const q=encodeURIComponent(x.name+" "+(city?city.name:t.region||"")), ll=city&&city.lat!=null?city.lat+","+city.lon:"";
    return `<div class="card dish ${on?"tried":""}">${img?`<img loading="lazy" alt="" src="${esc(img)}" onerror="this.remove()">`:""}
      <div class="dish-b"><div class="spread"><span class="eyebrow">${esc({dish:"Dish",sweet:"Sweet",drink:"Drink",cheese:"Cheese"}[x.kind]||"Dish")}${x.region?` · ${esc(x.region)}`:""}</span>${veg}</div>
      <h3>${esc(x.name)}</h3>${x.what?`<p class="small" style="margin:2px 0 4px">${esc(x.what)}</p>`:""}${x.ing?`<p class="small muted" style="margin:0 0 4px">Made with ${esc(x.ing)}</p>`:""}
      ${w.length?`<h4>Where to try it${city?" in "+esc(city.name):""}</h4><ol class="eatlist">${w.map(p=>{ const fl=fitLine(t,p);
        return `<li><div class="spread" style="align-items:baseline"><strong>${p.url?`<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name)}</a>`:esc(p.name)}</strong>${p.price?`<span class="small muted mono" style="flex:none">${esc(p.price)}</span>`:""}</div>
          ${p.why?`<span class="small">${esc(p.why)}</span>`:""}<span class="small muted">${esc([fl,p.src].filter(Boolean).join(" · "))}</span>
          <span class="eatmeta">${p.lat!=null?`<a href="https://www.google.com/maps/search/${encodeURIComponent(p.name)}/@${p.lat},${p.lon},17z" target="_blank" rel="noopener">Google</a>`:""}<a href="https://www.tripadvisor.com/Search?q=${encodeURIComponent(p.name+" "+(city?city.name:""))}" target="_blank" rel="noopener">Tripadvisor</a>${p.lat!=null&&(t.days||[]).length?`<button class="linkbtn" data-dish-add data-name="${esc(p.name)}" data-what="${esc(x.name)}" data-lat="${p.lat}" data-lon="${p.lon}">Add to a day</button>`:""}</span></li>`; }).join("")}</ol>`
        :`<p class="small muted" style="margin:6px 0">${city&&city.page&&LOC.guides[city.page]&&LOC.guides[city.page].busy?"Looking through the Wikivoyage guide…":"No named place yet. Locals' picks are a search away:"}</p>`}
      <div class="eatmeta">${ll?`<a href="https://www.google.com/maps/search/${encodeURIComponent(x.name)}/@${ll},14z" target="_blank" rel="noopener">Find nearby</a>`:""}<a href="https://www.reddit.com/search/?q=${encodeURIComponent("best "+x.name+" "+(city?city.name:t.region||""))}" target="_blank" rel="noopener">Reddit picks</a><a href="https://www.tripadvisor.com/Search?q=${q}" target="_blank" rel="noopener">Tripadvisor</a></div>
      <div class="row" style="margin-top:8px"><button class="btn sm ${on?"primary":""}" data-dish-tried="${esc(x.key)}" aria-pressed="${on}">${on?"Tried it ✓":"Mark as tried"}</button></div></div></div>`; };
  return `<div class="section-head"><h2>Eat like a local</h2><span class="small muted">${all.length?`Tried ${triedN} of ${all.length}`:""}</span></div>
   <div class="card foodbar">
    ${cities.length>1?`<div class="chips" role="group" aria-label="Town">${cities.map(x=>`<button class="chip ${x.key===S.foodCity?"on":""}" data-food-city="${esc(x.key)}" aria-pressed="${x.key===S.foodCity}">${esc(x.name)}</button>`).join("")}</div>`:""}
    <div class="row" style="justify-content:space-between">
     <div class="seg" role="group" aria-label="Kind">${[["all","All"],["dish","Dishes"],["sweet","Sweets"],["drink","Drinks"]].map(([k,l])=>`<button data-food-kind="${k}" aria-pressed="${kind===k}">${l} <span class="muted">${counts[k]||0}</span></button>`).join("")}</div>
     <label class="small row" style="gap:6px"><input type="checkbox" id="food-veg" data-food-veg ${vegOnly?"checked":""}> Hide meat and fish</label></div>
   </div>
   ${D&&D.busy&&!all.length?`<div class="empty">Finding the dishes ${esc(c.name)} is famous for…</div>`:D&&D.error&&!all.length?`<div class="empty">${esc(D.error)} <button class="linkbtn" data-local-retry>Try again</button></div>`
    :!list.length?`<div class="empty">${all.length?"Nothing here with these filters.":c?"No famous dishes recorded for "+esc(c.name)+" yet. Ask your AI assistant: the Copy prompt now asks for dishes and where to eat them.":""}</div>`
    :`<div class="grid cols-3 dishes">${list.map(card).join("")}</div>
      ${total>9?`<div class="row" style="justify-content:center;margin-top:10px"><button class="btn" data-food-all>${S.foodAll?"Show fewer":`Show all ${total}`}</button></div>`:""}`}
   <p class="small muted" style="margin:8px 0 0">Dishes from ${t.dishes&&t.dishes.length?"your trip file and ":""}Wikidata. Places from ${t.dishes&&t.dishes.length?"your trip file, ":""}Wikivoyage's writers and OpenStreetMap; no star ratings, so check reviews and opening hours.${(t.dishes||[]).some(d=>d.where.length)?" Places from an AI assistant can be wrong or closed: check before you go.":""}</p>`;
}
function foodClick(el){
  const t=trip(); if(!t) return false; const keep=()=>{ const y=window.scrollY; render(); window.scrollTo(0,y); };
  if(el.dataset.foodCity){ S.foodCity=el.dataset.foodCity; S.foodAll=false; keep(); return true; }
  if(el.dataset.foodKind){ S.foodKind=el.dataset.foodKind; keep(); return true; }
  if(el.hasAttribute("data-food-all")){ S.foodAll=!S.foodAll; keep(); return true; }
  if(el.hasAttribute("data-local-retry")){ retryLocal(t); return true; }
  if(el.dataset.dishTried){ const s=triedSet(t), k=el.dataset.dishTried; if(s.has(k)) s.delete(k); else s.add(k); saveJSON("ts.tried."+t.id,[...s]); keep(); return true; }
  if(el.hasAttribute("data-dish-add")){ const name=el.dataset.name, what=el.dataset.what, x={lat:+el.dataset.lat,lon:+el.dataset.lon};
    const key=newPlaceKey(t,name); t.places[key]={name,lat:x.lat,lon:x.lon,area:t.region||"",added:true};
    const b=bestDay(t,x); if(!b){ persistTrip(t); toast("Added "+name); keep(); return true; }
    insertIntoDay(t,b.d,key,name+" ("+what+")"); persistTrip(t); toast(`Added ${name} to ${fmtDay(b.d.date,true)}`); keep(); ensureWx(t,true); return true; }
  return false;
}

/* ---------- people, shared trips (Firebase) and expenses ----------
   Shared trips live in Firebase (free plan): one document per trip with its plan and member emails,
   plus sub-collections for booking ticks, expenses and a change log. Firebase keeps a copy on the
   device, so everything still works offline and syncs when the phone is back online.
   Without Firebase settings in config.json the app works exactly as before, on this device only. */
const FB_V="10.14.1";
const CLOUD={ready:false,loading:false,auth:null,db:null,fs:null,am:null,user:null,err:"",subs:{},tripSub:null,tripSubId:null};
S.shared={}; S.index={}; S.statusMeta={}; S.exp={}; S.activity={}; S.expEdit=null; S.peopleEdit=false; S.authMsg=""; S.authBusy=false;

function fbConfig(){ const f=S.cfg&&S.cfg.firebase; return f&&f.apiKey&&f.projectId? f : null; }
function myEmail(){ return CLOUD.user&&CLOUD.user.email? CLOUD.user.email.toLowerCase() : ""; }
function verified(){ return !!(CLOUD.user&&CLOUD.user.emailVerified); }
function isShared(t){ return !!(t&&S.shared[t.id]); }
function nowISO(){ return new Date().toISOString(); }
function cleanForCloud(o){ return JSON.parse(JSON.stringify(o)); }

async function initCloud(){
  const c=fbConfig(); if(!c||CLOUD.ready||CLOUD.loading) return; CLOUD.loading=true;
  try{
    const base=`https://www.gstatic.com/firebasejs/${FB_V}/`;
    const [appM,authM,fsM]=await Promise.all([import(base+"firebase-app.js"),import(base+"firebase-auth.js"),import(base+"firebase-firestore.js")]);
    const app=appM.initializeApp({apiKey:c.apiKey,authDomain:c.authDomain,projectId:c.projectId,appId:c.appId});
    const auth=authM.getAuth(app);
    let db; try{ db=fsM.initializeFirestore(app,{localCache:fsM.persistentLocalCache({tabManager:fsM.persistentMultipleTabManager()})}); }catch(e){ db=fsM.getFirestore(app); }
    if(c.emulator){ authM.connectAuthEmulator(auth,"http://127.0.0.1:9099",{disableWarnings:true}); fsM.connectFirestoreEmulator(db,"127.0.0.1",8080); }
    Object.assign(CLOUD,{ready:true,auth,db,fs:fsM,am:authM});
    authM.onAuthStateChanged(auth,u=>{ CLOUD.user=u;
      // one name everywhere: the account's name wins; an account without one takes the name typed on this device
      if(u&&u.displayName&&u.displayName!==S.userName){ S.userName=u.displayName; store.set("ts.name",u.displayName); }
      else if(u&&!u.displayName&&S.userName) authM.updateProfile(u,{displayName:S.userName}).catch(()=>{});
      if(u) S.authOpen=false; watchTrips(); render(); });
  }catch(e){ CLOUD.err="Couldn't load sign-in. Check your connection and reopen the app."; }
  CLOUD.loading=false; render();
}

/* --- trips shared with me --- */
function unsubAll(){ Object.values(CLOUD.subs).forEach(u=>{ try{u();}catch(e){} }); CLOUD.subs={}; if(CLOUD.tripSub){ CLOUD.tripSub(); CLOUD.tripSub=null; CLOUD.tripSubId=null; } }
// Every shared trip has two parts in Firebase:
//   tripIndex/{id}  a small record (title, dates, places, people, final balances) that everyone on the trip keeps
//   trips/{id}      the full plan, ticks, expenses and change log: the planner always, everyone else only until the trip is over
const OPEN_DAYS_AFTER=2;  // days after the last trip day that the group keeps full access
function openUntilFor(t){ const p=pd(t.end)||pd(t.start); return p? Date.UTC(p.y,p.mo,p.d)+(OPEN_DAYS_AFTER+1)*864e5 : Date.now()+365*864e5; }
function fullAccess(id){ const x=S.index[id]; return !!x&&(x.owner===myEmail()||Date.now()<x.openUntil); }
function summaryOf(t){ return {title:t.title||"",start:t.start||"",end:t.end||"",region:t.region||"",days:(t.days||[]).length,
  places:placeOrder(t).map(k=>t.places[k].name).slice(0,60), people:tripPeople(t)}; }
function watchTrips(){
  unsubAll(); S.shared={}; S.index={};
  if(!CLOUD.ready||!verified()) return;
  const {fs,db}=CLOUD;
  CLOUD.subs.index=fs.onSnapshot(fs.query(fs.collection(db,"tripIndex"),fs.where("members","array-contains",myEmail())), snap=>{
    const seen=new Set();
    snap.docs.forEach(d=>{ const x=d.data(); seen.add(d.id);
      S.index[d.id]={owner:x.owner,members:x.members||[],summary:x.summary||{},openUntil:x.openUntil&&x.openUntil.toMillis?x.openUntil.toMillis():0,balances:x.balances||null,spent:x.spent||0,currency:x.currency||"GBP"}; });
    Object.keys(S.index).forEach(id=>{ if(!seen.has(id)) delete S.index[id]; });
    syncAccess(); S.loaded=true; pickDefault(); render(); writeSwState();
  }, e=>{ CLOUD.err="Couldn't load shared trips: "+(e.code||e.message); render(); });
}
function stopSubs(id){ ["doc:","st:"].forEach(p=>{ if(CLOUD.subs[p+id]){ try{ CLOUD.subs[p+id](); }catch(e){} delete CLOUD.subs[p+id]; } }); if(CLOUD.tripSubId===id&&CLOUD.tripSub){ CLOUD.tripSub(); CLOUD.tripSub=null; CLOUD.tripSubId=null; } }
function purgeLocal(id){ // the trip is over and you weren't the planner: keep the record only
  delete S.localTrips[id]; delete S.status[id]; delete S.exp[id]; delete S.statusMeta[id]; delete S.activity[id];
  try{ const a=JSON.parse(store.get("tp.local")||"{}"); delete a[id]; store.set("tp.local",JSON.stringify(a)); ["tp.status.","ts.exp.","ts.wx.","ts.live.","ts.snap.","ts.chg."].forEach(k=>localStorage.removeItem(k+id)); }catch(e){}
  if(S.tripId===id&&S.screen==="trip"){ S.screen="home"; S.tripId=null; }
}
function syncAccess(){
  Object.keys(S.index).forEach(id=>{
    if(fullAccess(id)){ const x=S.index[id]; S.shared[id]={owner:x.owner,members:x.members}; if(!CLOUD.subs["doc:"+id]) watchTripDoc(id); if(!CLOUD.subs["st:"+id]) watchStatus(id); }
    else { delete S.shared[id]; stopSubs(id); if(S.localTrips[id]) purgeLocal(id); }
  });
  Object.keys(S.shared).forEach(id=>{ if(!S.index[id]){ delete S.shared[id]; stopSubs(id); if(sourceOf(id)==="shared") purgeLocal(id); } });
}
function watchTripDoc(id){
  const {fs,db}=CLOUD;
  CLOUD.subs["doc:"+id]=fs.onSnapshot(fs.doc(db,"trips",id), d=>{
    const x=d.exists()? d.data() : null; if(x&&x.trip&&!validate(x.trip)){ keepLocal(x.trip); setSource(id,"shared"); if(S.tripId===id||S.screen==="home") render(); }
  }, ()=>{ if(CLOUD.subs["doc:"+id]){ try{ CLOUD.subs["doc:"+id](); }catch(e){} delete CLOUD.subs["doc:"+id]; } setTimeout(()=>{ if(fullAccess(id)&&!CLOUD.subs["doc:"+id]) watchTripDoc(id); },2500); });
}
setInterval(()=>{ if(CLOUD.ready&&Object.keys(S.index).length){ syncAccess(); render(); } }, 10*60e3);
function watchStatus(id){
  const {fs,db}=CLOUD;
  CLOUD.subs["st:"+id]=fs.onSnapshot(fs.collection(db,"trips",id,"status"), snap=>{
    const cur=Object.assign({},S.status[id]); const meta={};
    snap.docs.forEach(d=>{ const x=d.data(); cur[d.id]=x.val; meta[d.id]={by:x.by,at:x.at}; });
    S.status[id]=cur; S.statusMeta[id]=meta; store.set("tp.status."+id,JSON.stringify(cur));
    if(S.tripId===id||S.screen==="home") render();
  }, ()=>{ // refused, usually because the trip was shared a moment ago and the server hasn't caught up: retry
    if(CLOUD.subs["st:"+id]){ try{ CLOUD.subs["st:"+id](); }catch(e){} delete CLOUD.subs["st:"+id]; }
    setTimeout(()=>{ if(fullAccess(id)&&!CLOUD.subs["st:"+id]) watchStatus(id); },2500);
  });
}
// expenses and the change log of the trip that's open
function ensureTripSub(t){
  if(!t||!isShared(t)||!CLOUD.ready){ return; }
  if(CLOUD.tripSubId===t.id) return;
  if(CLOUD.tripSub) CLOUD.tripSub();
  const {fs,db}=CLOUD; const id=t.id;
  const retry=()=>{ if(CLOUD.tripSubId!==id) return; if(CLOUD.tripSub) CLOUD.tripSub(); CLOUD.tripSub=null; CLOUD.tripSubId=null; setTimeout(()=>{ const t2=trip(); if(t2&&t2.id===id) ensureTripSub(t2); },2500); };
  const u1=fs.onSnapshot(fs.collection(db,"trips",id,"expenses"), snap=>{ S.exp[id]=snap.docs.map(d=>Object.assign({id:d.id},d.data())); saveJSON("ts.exp."+id,S.exp[id]); recordBalances(id); if(S.tripId===id) render(); }, retry);
  const u2=fs.onSnapshot(fs.query(fs.collection(db,"trips",id,"activity"),fs.orderBy("at","desc"),fs.limit(30)), snap=>{ S.activity[id]=snap.docs.map(d=>d.data()); if(S.tripId===id&&S.tab==="overview") render(); }, retry);
  CLOUD.tripSub=()=>{ u1(); u2(); }; CLOUD.tripSubId=id;
}
function logActivity(t,text){
  if(!isShared(t)) return; const {fs,db}=CLOUD;
  fs.addDoc(fs.collection(db,"trips",t.id,"activity"),{by:myEmail(),at:nowISO(),text}).catch(()=>{});
}
function cloudSaveTrip(t,note){
  if(!isShared(t)||!CLOUD.ready) return; const {fs,db}=CLOUD; const x=S.index[t.id];
  fs.updateDoc(fs.doc(db,"trips",t.id),{trip:cleanForCloud(t),updatedBy:myEmail(),updatedAt:nowISO()}).catch(e=>toast(e.code==="permission-denied"?"Only people on this trip can change it.":"Couldn't sync that change yet. It will retry when you're online."));
  if(x&&x.owner===myEmail()) fs.updateDoc(fs.doc(db,"tripIndex",t.id),{members:membersOf(t),summary:cleanForCloud(summaryOf(t)),openUntil:fs.Timestamp.fromMillis(openUntilFor(t)),currency:t.currency||"GBP"}).catch(()=>{});
  if(note) logActivity(t,note);
}
function recordBalances(id){ // keeps everyone's final balance on the record, so it survives after the trip closes
  const t=allTrips()[id], x=S.index[id]; if(!t||!x||!fullAccess(id)) return;
  const {B,spent}=balances(t); const bal={}; Object.entries(B).forEach(([k,b])=>bal[k]=b.bal);
  if(JSON.stringify(bal)===JSON.stringify(x.balances||{})&&spent===x.spent) return;
  x.balances=bal; x.spent=spent; const {fs,db}=CLOUD;
  fs.updateDoc(fs.doc(db,"tripIndex",id),{balances:bal,spent,balancesAt:nowISO()}).catch(()=>{});
}
function cloudSetStatus(t,kind,item,val){
  const {fs,db}=CLOUD; const key=kind+":"+item.id;
  fs.setDoc(fs.doc(db,"trips",t.id,"status",key),{val,by:myEmail(),at:nowISO()}).catch(()=>toast("Couldn't sync that tick yet."));
  logActivity(t,`marked ${item.title||item.name||item.id} as ${STATUS[val]||val}`);
}

/* --- people --- */
function tripPeople(t){
  if(Array.isArray(t.people)&&t.people.length) return t.people.map(p=>({name:String(p.name||"").trim()||String(p.email||"").split("@")[0],email:String(p.email||"").trim().toLowerCase()}));
  return (t.travellers||[]).map(n=>({name:n,email:""}));
}
function pKey(p){ return p.email? p.email : "n:"+slug(p.name); }
function membersOf(t){ const m=new Set(tripPeople(t).map(p=>p.email).filter(e=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))); const me=myEmail(); if(me) m.add(me); return [...m].slice(0,30); }
function personByKey(t,k){ const ps=tripPeople(t); return ps.find(p=>pKey(p)===k)||ps.find(p=>p.email&&p.email===k)||ps.find(p=>"n:"+slug(p.name)===k)||null; }
function nameOf(t,k){ if(!k) return "Someone"; const p=personByKey(t,k); if(p) return p.name; return k.startsWith("n:")? k.slice(2) : k.split("@")[0]; }
function meKey(t){ const me=myEmail(); const ps=tripPeople(t);
  if(me){ const p=ps.find(x=>x.email===me); if(p) return pKey(p); }
  const pick=store.get("ts.me."+t.id); if(pick&&ps.some(p=>pKey(p)===pick)) return pick;
  const byName=S.userName&&ps.find(p=>p.name.toLowerCase()===S.userName.toLowerCase()); return byName? pKey(byName) : null; }
function statusMetaLine(kind,b){ const t=trip(); const m=t&&S.statusMeta[t.id]&&S.statusMeta[t.id][kind+":"+b.id]; return m? `<span class="small muted">by ${esc(nameOf(t,m.by))} · ${esc(ago(m.at))}</span>` : ""; }

function authForm(){
  const up=S.authMode==="up";
  return `<form class="authform" data-auth-form>
    <div class="seg" role="tablist"><button type="button" data-auth-tab="in" aria-pressed="${!up}">Sign in</button><button type="button" data-auth-tab="up" aria-pressed="${up}">Create account</button></div>
    ${up?`<input id="au-name" placeholder="Your name" autocomplete="given-name" value="${esc(S.userName||"")}" aria-label="Your name" required>`:""}
    <input id="au-email" type="email" placeholder="Email" autocomplete="email" aria-label="Email" required>
    <input id="au-pass" type="password" placeholder="Password${up?" (6+ characters)":""}" autocomplete="${up?"new-password":"current-password"}" minlength="6" aria-label="Password" required>
    <div class="row"><button class="btn primary" ${S.authBusy?"disabled":""}>${up?"Create account":"Sign in"}</button>${up?"":`<button type="button" class="linkbtn small" data-auth-reset>Forgot password?</button>`}</div>
    ${S.authMsg?`<p class="small" role="status" style="margin:0;color:var(--bad)">${esc(S.authMsg)}</p>`:""}</form>`;
}
// The slim bar at the top of the home page: who you are, sign in or out, change name
function accountBar(){
  const u=CLOUD.user, name=S.userName;
  const nameBit = S.renaming
    ? `<form class="row" data-name-form style="flex:1"><input id="name-in" class="field" style="flex:1;min-width:120px;padding:6px 10px" placeholder="Your name" value="${esc(name||"")}" autocomplete="given-name"><button class="btn primary">Save</button><button type="button" class="btn" data-rename-cancel>Cancel</button></form>`
    : `<span class="acct-who"><span class="avatar sm">${esc((name||(u&&u.email)||"?").slice(0,1).toUpperCase())}</span><span><strong>${esc(name||"Guest")}</strong>${u?`<span class="small muted"> · ${esc(u.email)}</span>`:""}</span><button class="linkbtn small" data-rename>${name?"Change name":"Add your name"}</button></span>`;
  let right="";
  if(!fbConfig()) right="";
  else if(!CLOUD.ready) right=CLOUD.err?`<span class="small" style="color:var(--bad)">${esc(CLOUD.err)}</span>`:`<span class="small muted">…</span>`;
  else if(u&&u.emailVerified) right=`<button class="btn sm" data-auth-out>Sign out</button>`;
  else if(u) right=`<span class="small">Confirm the email we sent you, then</span><button class="btn sm primary" data-auth-check>I've confirmed</button><button class="btn sm" data-auth-resend>Resend</button><button class="btn sm" data-auth-out>Sign out</button>`;
  else right=`<span class="small muted acct-hint">Sign in to share trips with your group</span><button class="btn sm primary" data-acct-open aria-expanded="${!!S.authOpen}">${S.authOpen?"Close":"Sign in"}</button>`;
  return `<div class="acctbar"><div class="acct-row">${nameBit}<span class="acct-right">${right}</span></div>
    ${u&&!u.emailVerified&&S.authMsg?`<p class="small" style="margin:6px 0 0">${esc(S.authMsg)}</p>`:""}
    ${!u&&S.authOpen&&CLOUD.ready?authForm():""}</div>`;
}
function setName(v){
  v=String(v||"").trim().slice(0,40); S.userName=v; store.set("ts.name",v);
  if(CLOUD.ready&&CLOUD.user&&v) CLOUD.am.updateProfile(CLOUD.user,{displayName:v}).catch(()=>{});
}
function authError(e){ const c=(e&&e.code)||""; return ({"auth/invalid-credential":"Wrong email or password.","auth/wrong-password":"Wrong email or password.","auth/user-not-found":"No account with that email. Tap Create account.","auth/email-already-in-use":"That email already has an account. Tap Sign in.","auth/weak-password":"Use at least 6 characters for the password.","auth/invalid-email":"That email address doesn't look right.","auth/too-many-requests":"Too many tries. Wait a few minutes.","auth/network-request-failed":"No connection. Try again when you're online."})[c]||("Couldn't sign in ("+c+").");}
async function doAuth(mode){
  const email=($("#au-email")||{}).value, pass=($("#au-pass")||{}).value; const {am,auth}=CLOUD;
  if(!email||!pass){ S.authMsg="Enter your email and a password."; render(); return; }
  S.authBusy=true; S.authMsg=""; render();
  try{
    if(mode==="up"){ const nm=(($("#au-name")||{}).value||"").trim(); if(!nm){ S.authMsg="Add your name."; S.authBusy=false; render(); return; }
      const cred=await am.createUserWithEmailAndPassword(auth,email.trim(),pass); await am.updateProfile(cred.user,{displayName:nm}); setName(nm); CLOUD.user=auth.currentUser;
      await am.sendEmailVerification(cred.user); S.authMsg="We sent a confirmation link to "+email.trim()+". Open it, then tap I've confirmed."; }
    else await am.signInWithEmailAndPassword(auth,email.trim(),pass);
  }catch(e){ S.authMsg=authError(e); }
  S.authBusy=false; render();
}
async function authClick(el){
  const {am,auth}=CLOUD;
  if(el.dataset.authTab){ S.authMode=el.dataset.authTab; S.authMsg=""; render(); return true; }
  if(el.hasAttribute("data-acct-open")){ S.authOpen=!S.authOpen; S.authMsg=""; render(); if(S.authOpen){ const i=$("#au-email"); if(i) i.focus(); } return true; }
  if(el.hasAttribute("data-auth-out")){ await am.signOut(auth); S.shared={}; S.authMsg=""; render(); toast("Signed out"); return true; }
  if(el.hasAttribute("data-auth-resend")){ try{ await am.sendEmailVerification(auth.currentUser); S.authMsg="Sent. Check your inbox and spam folder."; }catch(e){ S.authMsg=authError(e); } render(); return true; }
  if(el.hasAttribute("data-auth-check")){ try{ await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); CLOUD.user=auth.currentUser; if(CLOUD.user.emailVerified){ S.authMsg=""; watchTrips(); toast("Email confirmed"); } else S.authMsg="Not confirmed yet. Open the link in the email first."; }catch(e){ S.authMsg=authError(e); } render(); return true; }
  if(el.hasAttribute("data-auth-reset")){ const email=($("#au-email")||{}).value; if(!email){ S.authMsg="Type your email first, then tap Forgot password."; render(); return true; } try{ await am.sendPasswordResetEmail(auth,email.trim()); S.authMsg="Password reset email sent."; }catch(e){ S.authMsg=authError(e); } render(); return true; }
  return false;
}

function peopleCard(t){
  const ps=tripPeople(t), sh=S.shared[t.id], me=myEmail();
  if(S.peopleEdit){
    return `<div class="card" id="people-card"><h3>People on this trip</h3><p class="small" style="margin:0 0 8px">Add an email for everyone who should see and change this trip. People without an email can still be part of expenses.</p>
      <form data-people-form class="form">${ps.concat([{name:"",email:""}]).map((p,i)=>`<div class="two prow"><input name="pn${i}" placeholder="Name" value="${esc(p.name)}" aria-label="Name ${i+1}"><input name="pe${i}" type="email" placeholder="Email (optional)" value="${esc(p.email)}" aria-label="Email ${i+1}"></div>`).join("")}
      <input type="hidden" name="count" value="${ps.length+1}"><div class="row"><button class="btn primary">Save people</button><button type="button" class="btn" data-people-add>Add another</button><button type="button" class="btn" data-people-cancel>Cancel</button></div></form></div>`;
  }
  let share;
  if(sh) share=`<p class="small" style="margin:8px 0 0"><span class="pill s-booked">Shared</span> Planned by <strong>${esc(nameOf(t,sh.owner))}</strong>. Everyone listed sees the plan, ticks and expenses live until ${esc(fmtDay(addDays(t.end,OPEN_DAYS_AFTER),true))}. After that, only the planner keeps the full trip; the others keep a record (dates, places, people and final balances).${sh.owner!==me?" Only the planner can add or remove people.":""}</p>`;
  else if(!fbConfig()) share=`<p class="small muted" style="margin:8px 0 0">Saved on this device only. Shared trips need the free Firebase setup (docs/shared-trips.md).</p>`;
  else if(!verified()) share= CLOUD.user? `<p class="small" style="margin:8px 0 0">Confirm your email first (see the bar at the top of the home page), then share from here.</p>` : `<p class="small" style="margin:8px 0">Sign in to share this trip so everyone sees the same bookings and expenses.</p>${CLOUD.ready?authForm():""}`;
  else share=`<p class="small" style="margin:8px 0">This trip is only on this device. Share it with the people above so you all see the same bookings, ticks and expenses.</p><button class="btn primary" data-share-group ${ps.some(p=>p.email)?"":"disabled"}>Share with the group</button>${ps.some(p=>p.email)?"":`<span class="small muted"> Add at least one email first.</span>`}`;
  return `<div class="card" id="people-card"><div class="spread"><h3>People</h3><button class="btn" data-people-edit ${sh&&sh.owner!==me?"disabled":""}>Edit</button></div>
    ${ps.length?`<ul class="plist">${ps.map(p=>`<li><span class="avatar">${esc((p.name||"?").slice(0,1).toUpperCase())}</span><span><strong>${esc(p.name)}</strong>${p.email===me&&me?` <span class="small muted">(you)</span>`:""}<br><span class="small muted">${p.email?esc(p.email):"No email"}</span></span>${sh&&p.email&&sh.members.includes(p.email)?`<span class="pill s-booked" style="margin-left:auto">Has access</span>`:""}</li>`).join("")}</ul>`:`<p class="small muted">No one added yet.</p>`}
    ${share}</div>`;
}
function savePeople(f){
  const t=trip(); const n=+f.count.value; const out=[];
  for(let i=0;i<n;i++){ const name=(f["pn"+i].value||"").trim(), email=(f["pe"+i].value||"").trim().toLowerCase();
    if(!name&&!email) continue; if(email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ toast("Check the email for "+(name||"row "+(i+1))); return; } out.push({name:name||email.split("@")[0],email}); }
  t.people=out; t.travellers=out.map(p=>p.name); S.peopleEdit=false; persistTrip(t,"updated the people on the trip"); render(); toast("Saved");
}
async function shareGroup(){
  const t=trip(); if(!t||!verified()) return; const {fs,db}=CLOUD; const me=myEmail();
  const ps=tripPeople(t); if(!ps.some(p=>p.email===me)){ ps.push({name:S.userName||me.split("@")[0],email:me}); t.people=ps; t.travellers=ps.map(p=>p.name); keepLocal(t); }
  try{
    await fs.setDoc(fs.doc(db,"tripIndex",t.id),{owner:me,members:membersOf(t),summary:cleanForCloud(summaryOf(t)),openUntil:fs.Timestamp.fromMillis(openUntilFor(t)),currency:t.currency||"GBP",createdAt:nowISO()});
    await fs.setDoc(fs.doc(db,"trips",t.id),{owner:me,trip:cleanForCloud(t),updatedBy:me,updatedAt:nowISO()});
    S.index[t.id]={owner:me,members:membersOf(t),summary:summaryOf(t),openUntil:openUntilFor(t),balances:null,spent:0,currency:t.currency||"GBP"};
    S.shared[t.id]={owner:me,members:membersOf(t)}; setSource(t.id,"shared");
    const st=S.status[t.id]||{}; const b=fs.writeBatch(db);
    Object.entries(st).filter(([k])=>!k.startsWith("check:")).forEach(([k,v])=>b.set(fs.doc(db,"trips",t.id,"status",k),{val:v,by:me,at:nowISO()}));
    (loadJSON("ts.exp."+t.id)||[]).forEach(x=>{ const c=Object.assign({},x); delete c.id; c.by=me; b.set(fs.doc(db,"trips",t.id,"expenses",x.id),c); });
    await b.commit(); logActivity(t,"shared the trip"); if(!CLOUD.subs["st:"+t.id]) watchStatus(t.id); if(!CLOUD.subs["doc:"+t.id]) watchTripDoc(t.id); ensureTripSub(t); render(); toast("Shared. Send everyone the app link.");
  }catch(e){ toast(e.code==="permission-denied"?"A shared trip with this name and year already exists and isn't yours. Rename the trip and try again.":"Couldn't share right now: "+(e.code||e.message)); }
}
function activityCard(t){
  const A=S.activity[t.id]; if(!isShared(t)) return "";
  return `<div class="card"><h3>Recent changes</h3>${A&&A.length?`<ul class="alog">${A.slice(0,8).map(a=>`<li><strong>${esc(nameOf(t,a.by))}</strong> ${esc(a.text)} <span class="small muted">· ${esc(ago(a.at))}</span></li>`).join("")}</ul>`:`<p class="small muted" style="margin:0">Nothing yet. Ticks and expenses show here with who made them.</p>`}</div>`;
}

/* --- expenses --- */
function expenses(t){ return isShared(t)? (S.exp[t.id]||loadJSON("ts.exp."+t.id)||[]) : (S.exp[t.id]||(S.exp[t.id]=loadJSON("ts.exp."+t.id)||[])); }
function fmtMoney(minor,cur){ return money(minor/100,cur||"GBP"); }
function shares(amount,keys){ const n=keys.length; if(!n) return {}; const base=Math.floor(amount/n); let r=amount-base*n; const o={}; keys.forEach(k=>{ o[k]=base+(r>0?1:0); if(r>0) r--; }); return o; }
function canonKey(t,k){ const p=personByKey(t,k); return p? pKey(p) : k; }
function balances(t){
  const ps=tripPeople(t); const B={}; ps.forEach(p=>B[pKey(p)]={paid:0,share:0});
  let spent=0;
  expenses(t).forEach(x=>{ const payer=canonKey(t,x.paidBy); const keys=(x.split||[]).map(k=>canonKey(t,k)); if(!keys.length) return;
    (B[payer]=B[payer]||{paid:0,share:0}).paid+=x.amount;
    Object.entries(shares(x.amount,keys)).forEach(([k,v])=>{ (B[k]=B[k]||{paid:0,share:0}).share+=v; });
    if(x.kind!=="payment") spent+=x.amount; });
  Object.values(B).forEach(b=>b.bal=b.paid-b.share);
  return {B,spent};
}
function settlements(B){
  const cr=[],db=[]; Object.entries(B).forEach(([k,b])=>{ if(b.bal>0) cr.push([k,b.bal]); else if(b.bal<0) db.push([k,-b.bal]); });
  cr.sort((a,b)=>b[1]-a[1]); db.sort((a,b)=>b[1]-a[1]); const out=[]; let i=0,j=0;
  while(i<db.length&&j<cr.length){ const amt=Math.min(db[i][1],cr[j][1]); if(amt>0) out.push({from:db[i][0],to:cr[j][0],amount:amt}); db[i][1]-=amt; cr[j][1]-=amt; if(db[i][1]===0) i++; if(cr[j][1]===0) j++; }
  return out;
}
function viewMoney(t){
  const ps=tripPeople(t), cur=t.currency||"GBP", me=meKey(t);
  if(!ps.length) return `<div class="empty"><h3 style="margin-bottom:6px">Add the people on this trip first</h3><p>Expenses are split between people. Add names (and emails to share).</p><button class="btn primary" data-go="overview">Add people</button></div>`;
  const {B,spent}=balances(t); const st=settlements(B); const list=expenses(t).slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.at||"").localeCompare(a.at||""));
  const E=S.expEdit&&list.find(x=>x.id===S.expEdit); const sym=(0).toLocaleString("en-GB",{style:"currency",currency:cur}).replace(/[\d.,\s]/g,"");
  const myB=me&&B[me];
  const defSplit=E? E.split.map(k=>canonKey(t,k)) : ps.map(pKey);
  return `
  ${!me?`<div class="card" style="margin-bottom:12px"><label class="small" for="me-pick"><strong>Which one is you?</strong> So Tripster can show what you owe.</label><select id="me-pick" class="field" style="margin-top:6px"><option value="">Choose…</option>${ps.map(p=>`<option value="${esc(pKey(p))}">${esc(p.name)}</option>`).join("")}</select></div>`:""}
  <div class="stats moneystats">
    <div class="card stat"><span class="small muted">Trip spend</span><b class="mono">${fmtMoney(spent,cur)}</b><span class="small muted">${list.filter(x=>x.kind!=="payment").length} expenses</span></div>
    ${myB?`<div class="card stat"><span class="small muted">Your share</span><b class="mono">${fmtMoney(myB.share,cur)}</b><span class="small muted">you paid ${fmtMoney(myB.paid,cur)}</span></div>
    <div class="card stat"><span class="small muted">${myB.bal>0?"You are owed":myB.bal<0?"You owe":"You're"}</span><b class="mono" style="color:${myB.bal>0?"var(--ok)":myB.bal<0?"var(--bad)":"inherit"}">${myB.bal===0?"Settled up":fmtMoney(Math.abs(myB.bal),cur)}</b><span class="small muted">overall</span></div>`:""}
  </div>
  <div class="grid cols-2" style="margin-top:14px">
    <div class="card"><h3>Settle up</h3>${st.length?`<ul class="settle">${st.map(s=>`<li><span><strong>${esc(nameOf(t,s.from))}</strong> pays <strong>${esc(nameOf(t,s.to))}</strong></span><span class="mono">${fmtMoney(s.amount,cur)}</span><button class="btn" data-settle="${esc(s.from)}|${esc(s.to)}|${s.amount}">Mark paid</button></li>`).join("")}</ul>`:`<p class="small muted" style="margin:0">Everyone is square.</p>`}</div>
    <div class="card"><h3>Balances</h3><table class="baltable"><thead><tr><th>Person</th><th>Paid</th><th>Share</th><th>Balance</th></tr></thead><tbody>${Object.entries(B).map(([k,b])=>`<tr><td>${esc(nameOf(t,k))}${k===me?` <span class="small muted">(you)</span>`:""}</td><td class="mono">${fmtMoney(b.paid,cur)}</td><td class="mono">${fmtMoney(b.share,cur)}</td><td class="mono" style="color:${b.bal>0?"var(--ok)":b.bal<0?"var(--bad)":"inherit"}">${b.bal>0?"+":b.bal<0?"−":""}${fmtMoney(Math.abs(b.bal),cur)}</td></tr>`).join("")}</tbody></table></div>
  </div>
  <div class="section-head"><h2>${E?"Edit expense":"Add an expense"}</h2></div>
  <form class="card form" data-exp-form>
    <div class="two"><div><label for="exp-desc">What for</label><input id="exp-desc" required maxlength="80" placeholder="e.g. Dinner in Vík" value="${esc(E?E.desc:"")}"></div>
      <div><label for="exp-amt">Amount (${esc(cur)})</label><div class="amt"><span>${esc(sym)}</span><input id="exp-amt" inputmode="decimal" required placeholder="0.00" value="${E?(E.amount/100).toFixed(2):""}"></div></div></div>
    <div class="two"><div><label for="exp-paid">Paid by</label><select id="exp-paid" class="field">${ps.map(p=>`<option value="${esc(pKey(p))}" ${(E?canonKey(t,E.paidBy):me)===pKey(p)?"selected":""}>${esc(p.name)}</option>`).join("")}</select></div>
      <div><label for="exp-date">Date</label><input id="exp-date" type="date" value="${esc(E?E.date:(todayISO()>=t.start&&todayISO()<=t.end?todayISO():t.start))}"></div></div>
    <div><label>Split equally between</label><div class="chips" role="group" aria-label="Split between">${ps.map(p=>`<label class="chip"><input type="checkbox" name="exp-split" value="${esc(pKey(p))}" ${defSplit.includes(pKey(p))?"checked":""}><span>${esc(p.name)}</span></label>`).join("")}<button type="button" class="linkbtn small" data-split-all>All</button></div>
      <p class="small muted" id="exp-each" style="margin:6px 0 0"></p></div>
    <div class="row"><button class="btn primary">${E?"Save changes":"Add expense"}</button>${E?`<button type="button" class="btn" data-exp-cancel>Cancel</button>`:""}</div>
  </form>
  <div class="section-head"><h2>Expenses</h2>${list.length?`<button class="btn" data-exp-csv>Download as spreadsheet (CSV)</button>`:""}</div>
  ${list.length?`<ul class="explist">${list.map(x=>{ const keys=(x.split||[]).map(k=>canonKey(t,k)); const sh=shares(x.amount,keys); const mine=me&&sh[me];
    return `<li class="card ${x.kind==="payment"?"pay":""}"><div class="spread"><div style="min-width:0"><strong>${esc(x.kind==="payment"?`${nameOf(t,x.paidBy)} paid ${nameOf(t,keys[0])}`:x.desc)}</strong><br>
      <span class="small muted">${esc(fmtDay(x.date,true))} · ${x.kind==="payment"?"settle-up":`${esc(nameOf(t,x.paidBy))} paid · split ${keys.length===ps.length?"between everyone":keys.map(k=>nameOf(t,k)).join(", ")}`}</span>
      ${mine&&x.kind!=="payment"?`<br><span class="small">Your share ${fmtMoney(mine,cur)}</span>`:""}${x.by?`<br><span class="small muted">added by ${esc(nameOf(t,x.by))}${x.at?" · "+esc(ago(x.at)):""}</span>`:""}</div>
      <div style="text-align:right"><b class="mono">${fmtMoney(x.amount,cur)}</b><div class="row" style="justify-content:flex-end;margin-top:6px">${x.kind!=="payment"?`<button class="linkbtn small" data-exp-edit="${esc(x.id)}">Edit</button>`:""}<button class="linkbtn small" data-exp-del="${esc(x.id)}">${S.confirm==="exp:"+x.id?"Tap again to delete":"Delete"}</button></div></div></div></li>`; }).join("")}</ul>`:`<div class="empty">No expenses yet. Add the first one above.</div>`}
  ${!isShared(t)?`<p class="small muted" style="margin-top:12px">Expenses are saved on this device. Share the trip with the group (Overview → People) so everyone adds and sees them.</p>`:""}`;
}
function expEachText(){
  const t=trip(); const el=$("#exp-each"); if(!el||!t) return;
  const amt=Math.round(parseFloat(String(($("#exp-amt")||{}).value||"").replace(/[^\d.]/g,""))*100);
  const keys=[...document.querySelectorAll('input[name="exp-split"]:checked')].map(x=>x.value);
  el.textContent = keys.length&&amt>0? `${fmtMoney(Math.floor(amt/keys.length),t.currency)} each for ${keys.length} ${keys.length===1?"person":"people"}${amt%keys.length?" (pennies rounded)":""}` : keys.length? "" : "Pick at least one person.";
}
function saveExpense(){
  const t=trip(); const desc=$("#exp-desc").value.trim(); const amt=Math.round(parseFloat(String($("#exp-amt").value).replace(/[^\d.]/g,""))*100);
  const keys=[...document.querySelectorAll('input[name="exp-split"]:checked')].map(x=>x.value);
  if(!desc){ toast("Say what the expense was for."); return; } if(!(amt>0)){ toast("Enter an amount."); return; } if(!keys.length){ toast("Pick who it was for."); return; }
  const E=S.expEdit&&expenses(t).find(x=>x.id===S.expEdit);
  const x={desc,amount:amt,paidBy:$("#exp-paid").value,split:keys,date:$("#exp-date").value||todayISO(),kind:"expense",by:myEmail()||meKey(t)||"",at:nowISO()};
  const id=E?E.id:("e"+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
  writeExpense(t,id,x, E?`edited "${desc}" (${fmtMoney(amt,t.currency)})`:`added "${desc}" (${fmtMoney(amt,t.currency)}, paid by ${nameOf(t,x.paidBy)})`);
  S.expEdit=null; const fm=document.querySelector("[data-exp-form]"); if(fm) fm.reset(); render(); toast(E?"Expense updated":"Expense added");
}
function writeExpense(t,id,x,note){
  if(isShared(t)){ const {fs,db}=CLOUD; const all=(S.exp[t.id]||[]).filter(e=>e.id!==id); S.exp[t.id]=all.concat([Object.assign({id},x)]);
    fs.setDoc(fs.doc(db,"trips",t.id,"expenses",id),Object.assign({},x,{by:myEmail()})).catch(e=>toast(e.code==="permission-denied"?"You're not on this trip's people list.":"Couldn't sync yet. It will retry when online.")); logActivity(t,note); }
  else { const all=expenses(t).filter(e=>e.id!==id).concat([Object.assign({id},x)]); S.exp[t.id]=all; saveJSON("ts.exp."+t.id,all); }
}
function deleteExpense(t,id){
  const x=expenses(t).find(e=>e.id===id);
  if(isShared(t)){ const {fs,db}=CLOUD; S.exp[t.id]=(S.exp[t.id]||[]).filter(e=>e.id!==id); fs.deleteDoc(fs.doc(db,"trips",t.id,"expenses",id)).catch(()=>{}); logActivity(t,`deleted "${x?x.desc:"an expense"}"`); }
  else { S.exp[t.id]=expenses(t).filter(e=>e.id!==id); saveJSON("ts.exp."+t.id,S.exp[t.id]); }
}
function exportCSV(t){
  const cur=t.currency||"GBP", ps=tripPeople(t), q=s=>`"${String(s).replace(/"/g,'""')}"`;
  const rows=[["Date","Description","Amount ("+cur+")","Paid by","Split between",...ps.map(p=>p.name+" share")].map(q).join(",")];
  expenses(t).slice().sort((a,b)=>(a.date||"").localeCompare(b.date||"")).forEach(x=>{ const keys=(x.split||[]).map(k=>canonKey(t,k)); const sh=shares(x.amount,keys);
    rows.push([x.date,x.kind==="payment"?"Settle-up":x.desc,(x.amount/100).toFixed(2),nameOf(t,x.paidBy),keys.map(k=>nameOf(t,k)).join("; "),...ps.map(p=>((sh[pKey(p)]||0)/100).toFixed(2))].map(q).join(",")); });
  const blob=new Blob([rows.join("\n")],{type:"text/csv"}); const url=URL.createObjectURL(blob), a=document.createElement("a"); a.href=url; a.download=t.id+"-expenses.csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),4000);
}
async function cloudClick(el){
  const t=trip();
  if(await authClick(el)) return true;
  if(el.hasAttribute("data-people-edit")){ S.peopleEdit=true; render(); const c=$("#people-card"); if(c) c.scrollIntoView({block:"start",behavior:"smooth"}); return true; }
  if(el.hasAttribute("data-people-cancel")){ S.peopleEdit=false; render(); return true; }
  if(el.hasAttribute("data-people-add")){ const f=el.closest("form"); const n=+f.count.value; const row=document.createElement("div"); row.className="two prow"; row.innerHTML=`<input name="pn${n}" placeholder="Name" aria-label="Name ${n+1}"><input name="pe${n}" type="email" placeholder="Email (optional)" aria-label="Email ${n+1}">`; f.count.value=n+1; f.insertBefore(row,f.count); row.querySelector("input").focus(); return true; }
  if(el.hasAttribute("data-share-group")){ shareGroup(); return true; }
  if(el.hasAttribute("data-story-keep")&&S.story){ const a=stories().filter(x=>!(x.title===S.story.title&&x.start===S.story.start)); a.unshift(S.story); saveJSON("ts.stories",a.slice(0,50)); render(); toast("Kept in your trip stories"); return true; }
  if(el.hasAttribute("data-story-forget")&&S.story){ saveJSON("ts.stories",stories().filter(x=>!(x.title===S.story.title&&x.start===S.story.start))); render(); toast("Removed"); return true; }
  if(el.dataset.story!==undefined){ const st=stories()[+el.dataset.story]; if(st){ S.story=st; S.screen="story"; render(); window.scrollTo({top:0}); } return true; }
  if(el.dataset.record){ S.recordId=el.dataset.record; S.screen="record"; render(); window.scrollTo({top:0}); return true; }
  if(el.dataset.expEdit){ S.expEdit=el.dataset.expEdit; render(); const f=document.querySelector("[data-exp-form]"); if(f) f.scrollIntoView({block:"start",behavior:"smooth"}); setTimeout(expEachText,0); return true; }
  if(el.hasAttribute("data-exp-cancel")){ S.expEdit=null; const fm=document.querySelector("[data-exp-form]"); if(fm) fm.reset(); render(); return true; }
  if(el.dataset.expDel){ const id=el.dataset.expDel; if(S.confirm!=="exp:"+id){ S.confirm="exp:"+id; render(); return true; } S.confirm=null; deleteExpense(t,id); render(); toast("Deleted"); return true; }
  if(el.dataset.settle){ const [from,to,amt]=el.dataset.settle.split("|"); writeExpense(t,"p"+Date.now().toString(36),{desc:"Settle-up",amount:+amt,paidBy:from,split:[to],date:todayISO(),kind:"payment",by:myEmail()||"",at:nowISO()},`recorded ${nameOf(t,from)} paying ${nameOf(t,to)} ${fmtMoney(+amt,t.currency)}`); render(); toast("Payment recorded"); return true; }
  if(el.hasAttribute("data-split-all")){ const boxes=[...document.querySelectorAll('input[name="exp-split"]')]; const all=boxes.every(b=>b.checked); boxes.forEach(b=>b.checked=!all); expEachText(); return true; }
  if(el.hasAttribute("data-exp-csv")){ exportCSV(t); return true; }
  return false;
}
function cloudSubmit(f){
  if(f.hasAttribute("data-auth-form")){ doAuth(S.authMode==="up"?"up":"in"); return true; }
  if(f.hasAttribute("data-people-form")){ savePeople(f); return true; }
  if(f.hasAttribute("data-exp-form")){ saveExpense(); return true; }
  return false;
}
function cloudChange(el){
  if(el.id==="me-pick"){ const t=trip(); if(el.value) store.set("ts.me."+t.id,el.value); render(); return true; }
  if(el.name==="exp-split"){ expEachText(); return true; }
  return false;
}

/* ---------- events ---------- */
let toastTimer;
function toast(m){ const el=$("#toast"); el.textContent=m; el.hidden=false; clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.hidden=true,2600); }
/* Page and tab changes run through the View Transitions API: the browser snapshots the old and
   new screens and animates them on the GPU (transform and opacity only). Tabs slide the way you
   move; opening a trip morphs the tapped trip title into the header. Reduced motion: instant. */
function navMotion(dir, change, morph){
  const calm=!document.startViewTransition||matchMedia("(prefers-reduced-motion: reduce)").matches;
  const enter=()=>{ const v=$("#view"); if(!v||calm) return; v.classList.remove("lg-enter"); void v.offsetWidth; v.classList.add("lg-enter"); clearTimeout(navMotion.t); navMotion.t=setTimeout(()=>v.classList.remove("lg-enter"),700); };
  if(calm){ change(); return; }
  document.documentElement.dataset.vt=dir;
  if(morph&&morph.from) morph.from.style.viewTransitionName="trip-title";
  const vt=document.startViewTransition(()=>{ if(morph&&morph.from) morph.from.style.viewTransitionName=""; change(); const to=morph&&morph.to&&morph.to(); if(to) to.style.viewTransitionName="trip-title"; enter(); });
  vt.finished.finally(()=>{ delete document.documentElement.dataset.vt; const to=document.querySelector('[style*="trip-title"]'); if(to) to.style.viewTransitionName=""; });
}
function go(tab){
  const from=TABS.findIndex(x=>x[0]===S.tab), to=TABS.findIndex(x=>x[0]===tab);
  const dir=S.screen!=="trip"? "up" : to<from? "back" : "fwd";
  navMotion(dir, ()=>{ S.screen="trip"; S.tab=tab; store.set("tp.tab",tab); S.confirm=null; render(); window.scrollTo({top:0}); });
  if(tab==="weather"){ const t=trip(); if(t) ensureWx(t); }
}
document.addEventListener("click", async e=>{
  const el=e.target.closest("button,[data-key],label"); if(!el) return;
  if(el.hasAttribute("data-home")){ const id=S.tripId, head=S.screen==="trip"? $("#top h1") : null;
    navMotion("back", ()=>{ S.screen="home"; S.confirm=null; render(); window.scrollTo({top:0}); }, head&&id? {from:head, to:()=>document.querySelector(`[data-open="${CSS.escape(id)}"] h3`)} : null); return; }
  if(el.dataset.tab) return go(el.dataset.tab);
  if(el.dataset.go) return go(el.dataset.go);
  if(el.dataset.day!==undefined && el.dataset.day){ S.day=el.dataset.day; S.hot=null; if(S.tab!=="days") go("days"); else render(); return; }
  if(el.dataset.filter){ S.filter=el.dataset.filter; return render(); }
  if(el.dataset.status){ const t=trip(); const list={booking:t.bookings,stay:t.stays,transport:t.transport}[el.dataset.kind]||[]; const item=list.find(x=>x.id===el.dataset.id); if(item) setStatus(el.dataset.kind,item,el.dataset.status); return; }
  if(el.dataset.open){ return openTrip(el.dataset.open,"overview"); }
  if(el.dataset.svc){ const k=el.dataset.svc; SVC_ON[k]=!SVC_ON[k]; saveJSON("tp.svcon",SVC_ON); return render(); }
  if(el.hasAttribute("data-svc-refresh")){ const t=trip(), day=t&&(t.days||[]).find(d=>d.date===S.day); if(!day) return; if(!navigator.onLine){ toast("Connect to the internet to refresh."); return; }
    S.svcBusy=svcKey(t,day); render(); await fetchServices(t,day,true); S.svcBusy=null; S.svcRev=(S.svcRev||0)+1; render(); toast("Updated"); return; }
  if(el.hasAttribute("data-live-open")){ S.liveDay=S.day; LIVE.follow=true; LIVE.target=null; S.screen="live"; render(); window.scrollTo({top:0}); return; }
  if(el.hasAttribute("data-live-close")){ liveLeave(); S.screen="trip"; S.tab="days"; render(); return; }
  if(el.dataset.liveDay){ S.liveDay=el.dataset.liveDay; LIVE.target=null; LIVE.follow=!!LIVE.pos; GL.key=""; render(); return; }
  if(el.hasAttribute("data-live-follow")){ LIVE.follow=!LIVE.follow; if(LIVE.follow&&!LIVE.pos) toast("Waiting for GPS…"); liveMe(); render(); return; }
  if(el.hasAttribute("data-live-fit")){ LIVE.follow=false; GL.key=""; render(); return; }
  if(el.hasAttribute("data-live-wake")){ await liveWake(); render(); return; }
  if(el.dataset.liveStop){ const t=trip(), day=t&&liveDays(t).find(d=>d.date===S.liveDay), st=day&&liveStops(t,day).find(x=>x.key===el.dataset.liveStop);
    if(st){ LIVE.target=st.key; if(LIVE.done[day.date]) delete LIVE.done[day.date][st.key]; LIVE.follow=false; if(GL.map) GL.map.easeTo({center:[st.lon,st.lat],zoom:Math.max(GL.map.getZoom(),13)}); paintLive(); const b=$("[data-live-follow]"); if(b){ b.classList.remove("primary"); b.textContent="Follow me"; } } return; }
  if(el.hasAttribute("data-gexp")){ S.gexp=!S.gexp; return render(); }
  if(el.dataset.kml){ const t=trip(); if(t) await exportKML(t,el.dataset.kml); return; }
  if(el.hasAttribute("data-copy-day")){ const t=trip(), day=t&&(t.days||[]).find(d=>d.date===S.day), u=day&&gmapsDay(t,day); if(!u) return;
    try{ if(navigator.share&&matchMedia("(pointer:coarse)").matches){ await navigator.share({title:day.title,url:u}); return; } await navigator.clipboard.writeText(u); toast("Link copied. Paste it in a browser signed in to any account."); }catch(err){ if(!err||err.name!=="AbortError") toast("Copy isn't available here."); } return; }
  if(await moreClicks(el)) return;
  if(el.dataset.save) return save(el.dataset.save);
  if(el.hasAttribute("data-install")&&S.installEvt){ S.installEvt.prompt(); try{ await S.installEvt.userChoice; }catch(err){} S.installEvt=null; render(); return; }
  if(el.hasAttribute("data-toggle-paste")){ const b=$("#paste-box"); b.hidden=!b.hidden; if(!b.hidden) $("#paste-in").focus(); return; }
  if(el.hasAttribute("data-load-paste")) return loadTripText($("#paste-in").value);
  if(el.dataset.copy!==undefined || el.hasAttribute("data-copy-template")){ const text=el.hasAttribute("data-copy-template")?JSON.stringify(TEMPLATE,null,2):el.dataset.copy;
    try{ await navigator.clipboard.writeText(text); toast("Copied"); }catch(err){ toast("Copy isn't available here. Select the text instead."); } return; }
  if(el.dataset.key!==undefined && el.closest("#view")){ S.hot = S.hot===el.dataset.key? null : el.dataset.key; render(); const li=document.querySelector(`.timeline li[data-key="${CSS.escape(S.hot||"")}"]`); if(li&&(el.tagName==="g"||el.classList.contains("glpin"))) li.scrollIntoView({block:"nearest",behavior:"smooth"}); }
});
document.addEventListener("input", e=>{ if(e.target&&e.target.id==="exp-amt") expEachText(); });
document.addEventListener("submit", e=>{ const f=e.target; e.preventDefault(); onSubmit(f); });
document.addEventListener("toggle", e=>{ const d=e.target; if(d.classList&&d.classList.contains("place")){ if(d.open) S.openPlace=d.dataset.place; else if(S.openPlace===d.dataset.place) S.openPlace=null; } }, true);
document.addEventListener("change", e=>{
  if(onChange(e.target)) return;
  if(e.target.id==="file-in"){ const f=e.target.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>loadTripText(String(r.result)); r.readAsText(f); e.target.value=""; }
  if(e.target.id==="backup-in"){ const f=e.target.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>restoreBackup(String(r.result)); r.readAsText(f); e.target.value=""; }
  if(e.target.dataset.check){ const t=trip(); const c=t.checklist.find(x=>x.id===e.target.dataset.check); if(c) setStatus("check",c,e.target.checked?"done":"todo"); }
});
window.addEventListener("resize", ()=>{ if(S.tab==="days"){ clearTimeout(window.__rz); window.__rz=setTimeout(render,150);} });

/* ---------- boot ---------- */
try{ const loc=JSON.parse(store.get("tp.local")||"{}"); Object.assign(S.localTrips,loc); Object.keys(loc).forEach(id=>{ try{ S.status[id]=JSON.parse(store.get("tp.status."+id)||"{}"); }catch(e){} }); }catch(e){}
render();
S.standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone===true;
addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); S.installEvt=e; if(S.tab==="offline"||S.screen==="home") render(); });
addEventListener("appinstalled", ()=>{ S.installEvt=null; toast("Installed"); });
addEventListener("online", ()=>{ renderHeader(); refreshAll(); }); addEventListener("offline", ()=>renderHeader());
document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible") refreshAll(); });
setInterval(()=>{ if(document.visibilityState==="visible") refreshAll(); }, 30*60e3);
// App settings (config.json): the optional data relay address.
countries().then(()=>{ if(S.screen==="builder"||S.tab==="explore") render(); });
S.cfg={}; fetch("config.json",{cache:"no-cache"}).then(r=>r.ok?r.json():{}).then(c=>{ S.cfg=c||{}; const t=trip(); if(t) loadLive(t,true); initCloud(); render(); }).catch(()=>{});
// Trips bundled with the app (trips/index.json). An uploaded copy of the same trip wins.
(async()=>{
  try{
    const r=await fetch("trips/index.json",{cache:"no-cache"}); const idx=await r.json();
    for(const path of (idx.trips||[])){
      try{ const t=await (await fetch(path,{cache:"no-cache"})).json(); if(validate(t)) continue;
        if(sourceOf(t.id)==="upload" && S.localTrips[t.id]) continue;
        keepLocal(t); setSource(t.id,"bundle"); if(!S.status[t.id]) S.status[t.id]={}; }catch(e){}
    }
  }catch(e){}
  S.loaded=true; pickDefault(); Object.keys(S.localTrips).forEach(id=>{ S.wx[id]=loadJSON("ts.wx."+id); recompute(S.localTrips[id]); }); render(); refreshAll(); writeSwState(); readIncoming();
})();
addEventListener("hashchange", ()=>readIncoming());
// remember which days are open on Explore, and look for ideas when a day opens
document.addEventListener("toggle", e=>{ const el=e.target; if(!(el instanceof HTMLDetailsElement)||!el.dataset.daygrp) return;
  S.openDays=S.openDays||{}; S.openDays[el.dataset.daygrp]=el.open; const t=trip(); if(!el.open||!t) return;
  const d=(t.days||[]).find(x=>x.date===el.dataset.daygrp); if(d){ loadDayIdeas(t,d); loadEats(t,d); } }, true);
if("serviceWorker" in navigator && location.protocol!=="file:"){
  // when a new version takes over, reload once so the page and its files match
  const hadController=!!navigator.serviceWorker.controller; let reloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{ if(!hadController||reloaded) return; reloaded=true; location.reload(); });
  document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible") swReg().then(r=>r&&r.update().catch(()=>{})); });
  navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(reg=>{
    S.swReady=!!navigator.serviceWorker.controller||!!reg.active;
    reg.addEventListener("updatefound",()=>{ const w=reg.installing; if(!w) return; w.addEventListener("statechange",()=>{ if(w.state==="installed"&&navigator.serviceWorker.controller) toast("App updated. It'll use the new version next time you open it."); if(w.state==="activated"){ S.swReady=true; if(S.tab==="offline"||S.screen==="home") render(); } }); });
  }).catch(()=>{});
}
function pickDefault(){ const all=allTrips(); if(!S.tripId||!all[S.tripId]){ const ids=Object.keys(all).sort((a,b)=>(all[a].start||"").localeCompare(all[b].start||"")); const up=ids.find(id=>(all[id].end||"")>=todayISO()); S.tripId=up||ids[0]||null; } }
})();
