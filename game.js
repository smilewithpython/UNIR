/* ============================================================
   UNIVERSAL REALTOR
   A black & white idle game. Sell real estate from RVs to Universes.
   Nested "Russian doll" tiers. Auto-sell toggle on tier 1, expands.
   Carpal-tunnel friendly: automation-first, hold-to-buy, big targets.
   ============================================================ */
(() => {
'use strict';

const SAVE_KEY = 'universalrealtor.save.v1';
const TICK_MS = 100;
const SAVE_EVERY = 4000;

/* ---------- number format ---------- */
const SUF = ['','K','M','B','T','Qa','Qi','Sx','Sp','Oc','No','Dc','UD','DD','TD','QaD','QiD','SxD','SpD','OcD','NoD','Vg'];
function fmt(n, short){
  if(!isFinite(n)) return '∞';
  if(n < 0) return '-'+fmt(-n,short);
  if(n < 1000) return (Number.isInteger(n)? n : n.toFixed(2)).toString();
  if(!short) return Math.floor(n).toLocaleString('en-US');
  const t = Math.floor(Math.log10(n)/3);
  if(t >= SUF.length) return n.toExponential(2);
  const v = n/Math.pow(10,t*3);
  return (v>=100?v.toFixed(0):v.toFixed(2))+SUF[t];
}
function money(n, short){ return '$'+fmt(n, short); }

/* ============================================================
   THE LADDER — nested tiers from RV up to Universe.
   For each tier:
     buyCost  : price to acquire one (in cash), scales by growth
     growth   : cost multiplier per unit owned
     income   : passive $/sec each unit generates (rent/yield)
     sale     : base $ you get each time you SELL one (manual or auto)
     buyer    : who you're selling to (flavor)
   Selling reduces owned by 1 and pays out `sale * saleMult`.
   You keep buying low / selling, while passive income compounds.
   ============================================================ */
const TIERS = [
  { id:'rv',        name:'RV',              buyer:'weekend drifters',       buyCost:4,       growth:1.05, income:0.16,   sale:28 },
  { id:'tiny',      name:'Tiny Home',       buyer:'minimalist couples',     buyCost:58,      growth:1.05, income:2.3,    sale:405 },
  { id:'house',     name:'House',           buyer:'young families',         buyCost:835,     growth:1.05, income:33,     sale:5850 },
  { id:'apartment', name:'Apartment Block', buyer:'property managers',      buyCost:12100,   growth:1.05, income:483,    sale:84500 },
  { id:'tower',     name:'Skyscraper',      buyer:'holding companies',      buyCost:174000,  growth:1.05, income:6980,   sale:1.22e6 },
  { id:'hood',      name:'Neighborhood',    buyer:'developers',             buyCost:2.52e6,  growth:1.05, income:101000, sale:1.76e7 },
  { id:'town',      name:'Town',            buyer:'county boards',          buyCost:3.64e7,  growth:1.05, income:1.46e6, sale:2.55e8 },
  { id:'city',      name:'City',            buyer:'mayors & magnates',      buyCost:5.26e8,  growth:1.05, income:2.1e7,  sale:3.68e9 },
  { id:'megacity',  name:'Megacity',        buyer:'national governments',   buyCost:7.6e9,   growth:1.05, income:3.04e8, sale:5.32e10 },
  { id:'island',    name:'Island',          buyer:'reclusive billionaires', buyCost:1.1e11,  growth:1.05, income:4.39e9, sale:7.69e11 },
  { id:'continent', name:'Continent',       buyer:'world coalitions',       buyCost:1.59e12, growth:1.05, income:6.35e10,sale:1.11e13 },
  { id:'planet',    name:'Planet',          buyer:'colonial consortiums',   buyCost:2.29e13, growth:1.05, income:9.18e11,sale:1.61e14 },
  { id:'moon',      name:'Moon & Asteroids',buyer:'mining guilds',          buyCost:3.31e14, growth:1.05, income:1.33e13,sale:2.32e15 },
  { id:'system',    name:'Solar System',    buyer:'stellar engineers',      buyCost:4.79e15, growth:1.05, income:1.92e14,sale:3.35e16 },
  { id:'galaxy',    name:'Galaxy',          buyer:'galactic federations',   buyCost:6.92e16, growth:1.05, income:2.77e15,sale:4.84e17 },
  { id:'universe',  name:'Universe',        buyer:'cosmic entities',        buyCost:1e18,    growth:1.05, income:4e16,   sale:7e18 },
];

/* ============================================================
   UPGRADES — global & per-tier. One-time purchases.
   kind: 'income'  global income x mult
         'sale'    global sale-value x mult
         'tierinc' specific tier income x
         'tiersale'specific tier sale x
         'autospeed' auto-sell faster
         'offline' better offline
   req: total earned needed before it appears
   ============================================================ */
const UPGRADES = [
  { id:'flyers',   name:'Glossy Flyers',        kind:'sale',   mult:2,   cost:250,     req:120,   desc:'Every property sells for 2x. Presentation matters.' },
  { id:'staging',  name:'Home Staging',         kind:'income', mult:2,   cost:2000,    req:1000,  desc:'Furnished units yield 2x passive income.' },
  { id:'rvboost',  name:'RV Dealership',        kind:'tiersale', tier:'rv', mult:5, cost:600, req:300, desc:'RVs sell for 5x. Move the lot.' },
  { id:'mls',      name:'MLS Access',           kind:'sale',   mult:2,   cost:25000,   req:12000, desc:'Listings reach more buyers. Sales x2.' },
  { id:'agents',   name:'Hire Agents',          kind:'income', mult:3,   cost:120000,  req:60000, desc:'A team works the portfolio. Income x3.' },
  { id:'fastauto', name:'Auto-Dialer',          kind:'autospeed', mult:1, cost:40000,  req:30000, desc:'Auto-sell fires noticeably faster.' },
  { id:'brand',    name:'National Brand',       kind:'sale',   mult:3,   cost:3.0e6,   req:1.5e6, desc:'Name recognition. Every sale x3.' },
  { id:'reit',     name:'Form a REIT',          kind:'income', mult:4,   cost:5.0e7,   req:2.5e7, desc:'Pooled assets. Passive income x4.' },
  { id:'fasta2',   name:'Predictive Pricing',   kind:'autospeed', mult:1, cost:8.0e7,  req:5.0e7, desc:'Auto-sell fires faster again.' },
  { id:'gov',      name:'Government Contracts',  kind:'sale',   mult:3,  cost:2.0e9,   req:1.0e9, desc:'Bulk deals with whole nations. Sales x3.' },
  { id:'orbital',  name:'Orbital Surveying',    kind:'income', mult:5,   cost:5.0e10,  req:2.5e10,desc:'Map and lease from orbit. Income x5.' },
  { id:'wormhole', name:'Wormhole Logistics',   kind:'sale',   mult:5,   cost:8.0e12,  req:4.0e12,desc:'Show properties across light-years instantly. Sales x5.' },
  { id:'fasta3',   name:'Quantum Brokerage',    kind:'autospeed', mult:1, cost:3.0e13, req:2.0e13,desc:'Auto-sell fires very fast.' },
  { id:'darkmatter',name:'Dark-Matter Mortgages',kind:'income', mult:6, cost:5.0e14,  req:2.5e14,desc:'Finance the unfinanceable. Income x6.' },
  { id:'multiverse',name:'Multiverse Listings', kind:'sale',   mult:6,   cost:1.0e17,  req:5.0e16,desc:'List the same universe in many realities. Sales x6.' },
  { id:'offline1', name:'Night-Shift Desk',     kind:'offline', mult:1,  cost:1.0e6,   req:5.0e5, desc:'Earn more while the app is closed.' },
];

/* ============================================================
   MILESTONES — permanent income bonuses
   ============================================================ */
const MILES = [
  { id:'firstsale', name:'First Sale',       desc:'Sell your first property.',        target:()=>1,    prog:s=>s.stats.sales,           reward:'+5% income',  mult:0.05 },
  { id:'autohands', name:'Hands Off',        desc:'Turn on Auto-Sell.',               target:()=>1,    prog:s=>s.everAuto?1:0,          reward:'+5% income',  mult:0.05 },
  { id:'tycoon',    name:'Tycoon',           desc:'Own 50 properties at once.',       target:()=>50,   prog:s=>ownedTotal(s),           reward:'+10% income', mult:0.10 },
  { id:'million',   name:'Millionaire',      desc:'Earn $1,000,000 total.',           target:()=>1e6,  prog:s=>s.totalEarned,           reward:'+10% income', mult:0.10 },
  { id:'spaceborn', name:'Off-World',        desc:'Own a Planet.',                    target:()=>1,    prog:s=>s.owned.planet||0,       reward:'+15% income', mult:0.15 },
  { id:'galactic',  name:'Galactic Broker',  desc:'Own a Galaxy.',                    target:()=>1,    prog:s=>s.owned.galaxy||0,       reward:'+20% income', mult:0.20 },
  { id:'firstdeed', name:'Liquidation',      desc:'Liquidate (prestige) once.',       target:()=>1,    prog:s=>s.deeds,                 reward:'+25% income', mult:0.25 },
  { id:'fullset',   name:'Full Spectrum',    desc:'Own one of every tier at once.',   target:()=>TIERS.length, prog:s=>TIERS.filter(t=>(s.owned[t.id]||0)>0).length, reward:'+25% income', mult:0.25 },
  { id:'sell1k',    name:'Closer',           desc:'Close 1,000 sales.',               target:()=>1000, prog:s=>s.stats.sales,           reward:'+15% income', mult:0.15 },
  { id:'universe',  name:'Landlord of Reality',desc:'Own a Universe.',                target:()=>1,    prog:s=>s.owned.universe||0,     reward:'+50% income', mult:0.50 },
];

/* ============================================================
   STATE
   ============================================================ */
function fresh(){
  return {
    cash:10, totalEarned:0,
    owned:{},        // tier id -> count currently owned
    autoUnlocked:{}, // tier id -> true (auto-sell available)
    autoOn:{},       // tier id -> true (auto-sell running)
    upgrades:{},     // id -> true
    miles:{},        // id -> true
    deeds:0,         // prestige currency
    liquidations:0,
    everAuto:false,
    buyMode:1,       // 1,10,'max'
    settings:{ big:false, haptics:true, short:true, dark:false },
    stats:{ sales:0, manualSales:0, started:Date.now() },
    lastSeen:Date.now(),
  };
}
let S = fresh();

/* ============================================================
   MATH
   ============================================================ */
function ownedTotal(s){ let n=0; for(const t of TIERS) n+=(s.owned[t.id]||0); return n; }

function buyCostOf(t, owned, qty){
  const c0 = t.buyCost*Math.pow(t.growth, owned);
  if(qty===1) return c0;
  return c0*(Math.pow(t.growth,qty)-1)/(t.growth-1);
}
function maxBuy(t, owned, cash){
  const c0 = t.buyCost*Math.pow(t.growth, owned);
  if(cash < c0) return 0;
  const r=t.growth;
  return Math.max(1, Math.floor(Math.log(cash*(r-1)/c0+1)/Math.log(r)));
}

function incomeMult(s){
  let m=1;
  for(const u of UPGRADES) if(s.upgrades[u.id] && u.kind==='income') m*=u.mult;
  for(const ms of MILES) if(s.miles[ms.id]) m*=(1+ms.mult);
  m *= (1 + 0.20*s.deeds);      // each deed = +20% income permanently
  return m;
}
function tierIncomeMult(s, id){
  let m=1;
  for(const u of UPGRADES) if(s.upgrades[u.id] && u.kind==='tierinc' && u.tier===id) m*=u.mult;
  return m;
}
function saleMult(s){
  let m=1;
  for(const u of UPGRADES) if(s.upgrades[u.id] && u.kind==='sale') m*=u.mult;
  m *= (1 + 0.20*s.deeds);
  return m;
}
function tierSaleMult(s, id){
  let m=1;
  for(const u of UPGRADES) if(s.upgrades[u.id] && u.kind==='tiersale' && u.tier===id) m*=u.mult;
  return m;
}

function rate(s){
  let total=0;
  for(const t of TIERS){
    const o=s.owned[t.id]||0;
    total += o * t.income * tierIncomeMult(s,t.id);
  }
  return total * incomeMult(s);
}
function saleValue(s, t){
  return t.sale * saleMult(s) * tierSaleMult(s,t.id);
}
function netWorth(s){
  // cash + resale value of everything owned
  let nw=s.cash;
  for(const t of TIERS) nw += (s.owned[t.id]||0)*saleValue(s,t);
  return nw;
}

function autoInterval(s){
  let base=1500;
  for(const u of UPGRADES) if(s.upgrades[u.id] && u.kind==='autospeed') base*=0.6;
  return Math.max(200, base);
}

/* prestige: deeds you'd get from liquidating now (based on net worth) */
function deedsOnLiquidate(s){
  const nw = netWorth(s);
  if(nw < 1e9) return 0;            // need $1B net worth for first liquidation
  return Math.floor(Math.pow(nw/1e9, 0.4));
}

/* ============================================================
   ACTIONS
   ============================================================ */
function buy(id, qty){
  const t = TIERS.find(x=>x.id===id); if(!t) return false;
  const owned = S.owned[id]||0;
  if(S.buyMode==='max') qty = Math.max(1, maxBuy(t, owned, S.cash));
  const cost = buyCostOf(t, owned, qty);
  if(S.cash < cost) return false;
  S.cash -= cost; S.owned[id]=owned+qty;
  // unlock auto-sell for tier 1 immediately on first buy; others unlock via upgrades/progress
  haptic(6);
  return true;
}

function sell(id, qty, fromAuto){
  const t = TIERS.find(x=>x.id===id); if(!t) return false;
  let owned = S.owned[id]||0;
  if(owned<=0) return false;
  qty = Math.min(qty, owned);
  const per = saleValue(S, t);
  const gain = per*qty;
  S.owned[id]=owned-qty;
  S.cash += gain; S.totalEarned += gain;
  S.stats.sales += qty;
  if(!fromAuto) S.stats.manualSales += qty;
  haptic(fromAuto?0:8);
  return gain;
}

/* Auto-sell unlock rules:
   - Tier 0 (RV): unlocked as soon as you own one. This is the "first tab auto option".
   - Each higher tier unlocks auto once you've owned >=10 of it (you've proven the trade). */
function refreshAutoUnlocks(){
  TIERS.forEach((t,i)=>{
    if(S.autoUnlocked[t.id]) return;
    if(i===0){ if((S.owned[t.id]||0)>0) S.autoUnlocked[t.id]=true; }
    else { if((S.owned[t.id]||0)>=10) S.autoUnlocked[t.id]=true; }
  });
}

function buyUpgrade(id){
  const u = UPGRADES.find(x=>x.id===id); if(!u) return false;
  if(S.upgrades[id]) return false;
  if(S.cash < u.cost) return false;
  S.cash -= u.cost; S.upgrades[id]=true;
  haptic(12);
  toast('Purchased: '+u.name);
  return true;
}

function liquidate(){
  const d = deedsOnLiquidate(S);
  if(d<=0) return;
  S.deeds += d; S.liquidations++;
  // reset run
  S.cash=0; S.totalEarned=0; S.owned={}; S.autoUnlocked={}; S.autoOn={}; S.upgrades={};
  haptic([10,40,10,40,10]);
  toast('LIQUIDATED. +'+d+' deeds. Income permanently +'+(d*20)+'%.');
  renderAll();
}

/* ============================================================
   PERSISTENCE
   ============================================================ */
function save(){ S.lastSeen=Date.now(); try{ localStorage.setItem(SAVE_KEY, JSON.stringify(S)); }catch(e){} }
function load(){
  try{
    const raw=localStorage.getItem(SAVE_KEY); if(!raw) return false;
    const d=JSON.parse(raw);
    S=Object.assign(fresh(), d);
    S.settings=Object.assign(fresh().settings, d.settings||{});
    S.stats=Object.assign(fresh().stats, d.stats||{});
    return true;
  }catch(e){ return false; }
}
let pendingOffline=null;
function applyOffline(){
  const now=Date.now();
  const el=Math.min((now-(S.lastSeen||now))/1000, 60*60*12);
  if(el<30) return;
  let frac=0.5;
  if(S.upgrades.offline1) frac=0.85;
  const gained=rate(S)*el*frac;
  if(gained>1){ S.cash+=gained; S.totalEarned+=gained; pendingOffline={gained, el}; }
}

/* ============================================================
   UI
   ============================================================ */
const $=s=>document.querySelector(s);
const el={};
function cache(){
  el.cash=$('#cash'); el.rate=$('#rate'); el.netWorth=$('#netWorth');
  el.prestigeBar=$('#prestigeBar'); el.deeds=$('#deeds'); el.deedBonus=$('#deedBonus');
  el.portfolio=$('#portfolioPanel'); el.upgrades=$('#upgradesPanel');
  el.empire=$('#empirePanel'); el.miles=$('#milestonesPanel');
  el.empireTab=$('#empireTab'); el.upBadge=$('#upBadge');
  el.toast=$('#toast'); el.floaters=$('#floaters');
}
function haptic(p){ if(S.settings.haptics && navigator.vibrate){ navigator.vibrate(p); } }
function toast(m, ms=2200){ el.toast.textContent=m; el.toast.classList.remove('hidden'); clearTimeout(toast._t); toast._t=setTimeout(()=>el.toast.classList.add('hidden'), ms); }
function floater(text,x,y){
  const f=document.createElement('div'); f.className='floater'; f.textContent=text;
  f.style.left=Math.max(8,Math.min(x, window.innerWidth-120))+'px'; f.style.top=y+'px';
  el.floaters.appendChild(f); setTimeout(()=>f.remove(),1000);
}

/* ---------- HUD ---------- */
function updateHUD(){
  el.cash.textContent=money(S.cash, S.settings.short);
  el.rate.textContent=money(rate(S), S.settings.short)+' / sec';
  el.netWorth.textContent='net worth: '+money(netWorth(S), S.settings.short);
  if(S.deeds>0 || S.liquidations>0){
    el.prestigeBar.classList.remove('hidden');
    el.deeds.textContent=S.deeds+' deed'+(S.deeds===1?'':'s');
    el.deedBonus.textContent='+'+fmt(S.deeds*20,true)+'% income';
  }
}

/* ---------- PORTFOLIO ---------- */
function renderPortfolio(){
  let html=`<div class="mode-row">
    <button data-buymode="1" class="${S.buyMode===1?'sel':''}">BUY 1</button>
    <button data-buymode="10" class="${S.buyMode===10?'sel':''}">BUY 10</button>
    <button data-buymode="max" class="${S.buyMode==='max'?'sel':''}">BUY MAX</button>
  </div>`;
  let shownAny=false;
  TIERS.forEach((t,i)=>{
    const owned=S.owned[t.id]||0;
    const prevOwned = i===0 || (S.owned[TIERS[i-1].id]||0)>0;
    const reveal = owned>0 || (prevOwned && S.cash>=t.buyCost*0.4) || S.totalEarned>=t.buyCost*0.4;
    if(!reveal) return;
    shownAny=true;
    let qty = S.buyMode==='max'? Math.max(1, maxBuy(t, owned, S.cash)) : S.buyMode;
    const bcost = buyCostOf(t, owned, qty);
    const canBuy = S.cash>=bcost;
    const per = saleValue(S, t);
    const inc = t.income*tierIncomeMult(S,t.id)*incomeMult(S);
    const canSell = owned>0;
    const autoUnlocked = !!S.autoUnlocked[t.id];
    const autoOn = !!S.autoOn[t.id];

    html += `<div class="prop">
      <div class="prop-top">
        <span class="prop-name">${t.name}</span>
        <span class="prop-owned">owned: ${fmt(owned,S.settings.short)}</span>
      </div>
      <div class="prop-buyer">buyers: ${t.buyer}</div>
      <div class="prop-stats">sells for ${money(per,S.settings.short)} · yields ${money(inc,S.settings.short)}/s each</div>
      <div class="prop-actions">
        <button data-buy="${t.id}" class="${canBuy?'afford':''}" ${canBuy?'':'disabled'}>
          ${S.buyMode==='max'?('BUY ×'+qty):('BUY '+qty)}<span class="cost">${money(bcost,S.settings.short)}</span>
        </button>
        <button data-sell="${t.id}" ${canSell?'':'disabled'}>
          SELL 1<span class="cost">+${money(per,S.settings.short)}</span>
        </button>
      </div>
      <div class="auto-row">
        <span class="auto-label">AUTO-SELL ${t.name}${autoUnlocked?'':' '}</span>
        ${ autoUnlocked
          ? `<button class="switch ${autoOn?'on':''}" data-auto="${t.id}" aria-pressed="${autoOn}"><span class="knob"></span></button>`
          : `<span class="locked-note">${i===0?'own one to unlock':'own 10 to unlock'}</span>` }
      </div>
    </div>`;
  });
  if(!shownAny) html+=`<p style="text-align:center;color:var(--mut);padding:24px">Buy your first RV cheap, sell it for profit, repeat.</p>`;
  el.portfolio.innerHTML=html;
}

/* ---------- UPGRADES ---------- */
function renderUpgrades(){
  let html=`<div class="section-head">UPGRADES — one-time, permanent</div>`;
  let any=false, pending=0;
  UPGRADES.forEach(u=>{
    const bought=!!S.upgrades[u.id];
    if(!bought && S.totalEarned < u.req) return;
    any=true;
    const can=!bought && S.cash>=u.cost;
    if(can) pending++;
    html+=`<div class="upg ${bought?'bought':''}">
      <div class="upg-top">
        <span class="upg-name">${u.name}</span>
        <span class="upg-cost">${bought?'OWNED':money(u.cost,S.settings.short)}</span>
      </div>
      <div class="upg-desc">${u.desc}</div>
      ${bought?'':`<button class="upg-buy ${can?'afford':''}" data-upg="${u.id}" ${can?'':'disabled'}>BUY</button>`}
    </div>`;
  });
  if(!any) html+=`<p style="text-align:center;color:var(--mut);padding:24px">Upgrades appear as your business grows.</p>`;
  el.upgrades.innerHTML=html;
  if(pending>0){ el.upBadge.classList.remove('hidden'); el.upBadge.textContent=pending; }
  else el.upBadge.classList.add('hidden');
}

/* ---------- EMPIRE (prestige) ---------- */
function renderEmpire(){
  const d=deedsOnLiquidate(S);
  const can=d>0;
  el.empire.innerHTML=`<div class="empire-wrap">
    <h3>LIQUIDATE</h3>
    <p>Sell off your entire empire and walk away with <b>Deeds</b> — proof of the deals you've closed.
    Each deed permanently grants <b>+20% income AND +20% sale value</b>, across every future run.</p>
    <div class="deed-num">+${d} deed${d===1?'':'s'}</div>
    <div class="deed-sub">you hold ${S.deeds} deed${S.deeds===1?'':'s'} (+${fmt(S.deeds*20,true)}% income &amp; sales) · liquidations: ${S.liquidations}</div>
    <button class="empire-btn" id="doLiquidate" ${can?'':'disabled'}>
      ${can?'LIQUIDATE THE EMPIRE':'REACH $1B NET WORTH TO LIQUIDATE'}
    </button>
    <div class="empire-box"><div class="h">KEPT</div><div class="b">Deeds &amp; their bonus · milestones · settings.</div></div>
    <div class="empire-box"><div class="h">RESET</div><div class="b">Cash, every property, and all upgrades — you rebuild faster and richer each time.</div></div>
  </div>`;
}

/* ---------- MILESTONES ---------- */
function renderMiles(){
  let done=0, html='';
  MILES.forEach(m=>{
    const complete=!!S.miles[m.id];
    if(complete) done++;
    const target=m.target(S), prog=Math.min(m.prog(S), target);
    const pct=Math.min(100, 100*prog/target);
    html+=`<div class="ms ${complete?'done':'pending'}">
      <div class="ms-top">
        <span class="ms-name">${complete?'[x] ':'[ ] '}${m.name}</span>
        <span class="ms-rew">${m.reward}</span>
      </div>
      <div class="ms-desc">${m.desc}</div>
      <div class="ms-bar"><i style="width:${pct}%"></i></div>
    </div>`;
  });
  const playH=((Date.now()-(S.stats.started||Date.now()))/3600000).toFixed(1);
  el.miles.innerHTML=`<div class="section-head">RECORDS — ${done}/${MILES.length} milestones</div>`+html+
    `<div class="stat-grid">
      <div>TOTAL EARNED<b>${money(S.totalEarned,S.settings.short)}</b></div>
      <div>SALES CLOSED<b>${fmt(S.stats.sales,S.settings.short)}</b></div>
      <div>PROPERTIES<b>${fmt(ownedTotal(S),S.settings.short)}</b></div>
      <div>DEEDS<b>${S.deeds}</b></div>
    </div>`;
}

function renderAll(){ renderPortfolio(); renderUpgrades(); renderEmpire(); renderMiles(); updateHUD(); }
let activeTab='portfolio';
function renderActive(){
  if(activeTab==='portfolio') renderPortfolio();
  else if(activeTab==='upgrades') renderUpgrades();
  else if(activeTab==='empire') renderEmpire();
  else if(activeTab==='milestones') renderMiles();
  // keep badge fresh always
  let pending=0; UPGRADES.forEach(u=>{ if(!S.upgrades[u.id] && S.totalEarned>=u.req && S.cash>=u.cost) pending++; });
  if(pending>0){ el.upBadge.classList.remove('hidden'); el.upBadge.textContent=pending; } else el.upBadge.classList.add('hidden');
}

/* ============================================================
   MILESTONE CHECK
   ============================================================ */
function checkMiles(){
  MILES.forEach(m=>{
    if(!S.miles[m.id] && m.prog(S)>=m.target(S)){
      S.miles[m.id]=true; toast('MILESTONE: '+m.name+' — '+m.reward);
      haptic([8,30,8]);
    }
  });
}

/* ============================================================
   LOOP
   ============================================================ */
let last=Date.now();
let autoAccum={};
function tick(){
  const now=Date.now(); const dt=(now-last)/1000; last=now;
  // passive income
  const inc=rate(S)*dt; S.cash+=inc; S.totalEarned+=inc;

  refreshAutoUnlocks();
  // auto-sell
  const interval=autoInterval(S);
  TIERS.forEach(t=>{
    if(S.autoUnlocked[t.id] && S.autoOn[t.id]){
      autoAccum[t.id]=(autoAccum[t.id]||0)+TICK_MS;
      if(autoAccum[t.id]>=interval){
        autoAccum[t.id]=0;
        if((S.owned[t.id]||0)>0){ sell(t.id, 1, true); }
      }
    }
  });

  checkMiles();
  if(netWorth(S)>=1e9 || S.liquidations>0) el.empireTab.classList.remove('locked');
  updateHUD();
}

/* ============================================================
   EVENTS
   ============================================================ */
function bind(){
  // tabs
  document.querySelectorAll('.tab').forEach(tab=>{
    tab.addEventListener('click',()=>{
      if(tab.classList.contains('locked')){ toast('EMPIRE unlocks at $1B net worth.'); return; }
      activeTab=tab.dataset.tab;
      document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active', t===tab));
      document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active', p.dataset.panel===activeTab));
      renderActive();
    });
  });

  // delegated actions on panels, with hold-to-repeat for buy/sell
  let holdTimer=null, holdAction=null;
  const panels=$('#panels');
  panels.addEventListener('pointerdown', e=>{
    const buyBtn=e.target.closest('[data-buy]');
    const sellBtn=e.target.closest('[data-sell]');
    const autoBtn=e.target.closest('[data-auto]');
    const upgBtn=e.target.closest('[data-upg]');
    const modeBtn=e.target.closest('[data-buymode]');
    const liq=e.target.closest('#doLiquidate');

    if(modeBtn){ const m=modeBtn.dataset.buymode; S.buyMode=(m==='max'?'max':+m); renderPortfolio(); return; }
    if(liq){ liquidate(); return; }

    if(autoBtn){
      const id=autoBtn.dataset.auto;
      S.autoOn[id]=!S.autoOn[id];
      if(S.autoOn[id]){ S.everAuto=true; }
      haptic(8);
      renderPortfolio();
      return;
    }

    if(upgBtn && !upgBtn.disabled){
      if(buyUpgrade(upgBtn.dataset.upg)) renderActive();
      return;
    }

    if(buyBtn && !buyBtn.disabled){
      const id=buyBtn.dataset.buy;
      const r=buyBtn.getBoundingClientRect();
      if(buy(id, S.buyMode==='max'?0:S.buyMode)){ renderPortfolio(); }
      // hold to repeat-buy
      let delay=400;
      const rep=()=>{
        if(!holdAction) return;
        if(buy(id, S.buyMode==='max'?0:S.buyMode)) renderPortfolio();
        delay=Math.max(70, delay*0.8); holdTimer=setTimeout(rep, delay);
      };
      holdAction={id}; holdTimer=setTimeout(rep, delay);
      return;
    }

    if(sellBtn && !sellBtn.disabled){
      const id=sellBtn.dataset.sell;
      const t=TIERS.find(x=>x.id===id);
      const r=sellBtn.getBoundingClientRect();
      const g=sell(id,1,false);
      if(g) floater('+'+money(g,S.settings.short), r.left, r.top-10);
      renderPortfolio();
      // hold to repeat-sell
      let delay=380;
      const rep=()=>{
        if(!holdAction) return;
        const g2=sell(id,1,false);
        if(g2){ const rr=sellBtn.getBoundingClientRect(); floater('+'+money(g2,S.settings.short), rr.left, rr.top-10); }
        renderPortfolio();
        delay=Math.max(70, delay*0.82); holdTimer=setTimeout(rep, delay);
      };
      holdAction={id}; holdTimer=setTimeout(rep, delay);
      return;
    }
  });
  const stop=()=>{ holdAction=null; if(holdTimer){clearTimeout(holdTimer); holdTimer=null;} };
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);

  // menu
  $('#menuBtn').addEventListener('click', ()=>$('#menuOverlay').classList.remove('hidden'));
  $('#closeMenu').addEventListener('click', ()=>{ $('#menuOverlay').classList.add('hidden'); save(); });
  $('#setBig').addEventListener('change', e=>{ S.settings.big=e.target.checked; applySettings(); });
  $('#setHaptics').addEventListener('change', e=>{ S.settings.haptics=e.target.checked; });
  $('#setShort').addEventListener('change', e=>{ S.settings.short=e.target.checked; renderAll(); });
  $('#setDark').addEventListener('change', e=>{ S.settings.dark=e.target.checked; applySettings(); });

  $('#exportBtn').addEventListener('click', ()=>{
    save(); const code=btoa(unescape(encodeURIComponent(JSON.stringify(S))));
    navigator.clipboard?.writeText(code);
    prompt('Save code (copied). Keep it safe:', code);
  });
  $('#importBtn').addEventListener('click', ()=>{
    const code=prompt('Paste a save code:'); if(!code) return;
    try{ const d=JSON.parse(decodeURIComponent(escape(atob(code.trim())))); S=Object.assign(fresh(),d); applySettings(); renderAll(); save(); toast('Save imported.'); }
    catch(e){ toast('Invalid code.'); }
  });
  $('#hardReset').addEventListener('click', ()=>{
    if(confirm('Wipe everything? This cannot be undone.')){
      localStorage.removeItem(SAVE_KEY); S=fresh(); applySettings(); renderAll(); save();
      $('#menuOverlay').classList.add('hidden'); el.empireTab.classList.add('locked');
      toast('Fresh start. Go buy an RV.');
    }
  });

  document.addEventListener('visibilitychange', ()=>{ if(document.hidden) save(); });
  window.addEventListener('pagehide', save);
}

function applySettings(){
  document.body.classList.toggle('big', S.settings.big);
  document.body.classList.toggle('dark', S.settings.dark);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', S.settings.dark?'#000000':'#ffffff');
  $('#setBig').checked=S.settings.big;
  $('#setHaptics').checked=S.settings.haptics;
  $('#setShort').checked=S.settings.short;
  $('#setDark').checked=S.settings.dark;
}

/* ============================================================
   BOOT
   ============================================================ */
function boot(){
  cache();
  const had=load();
  applySettings();
  if(had){
    applyOffline();
    refreshAutoUnlocks();
    if(netWorth(S)>=1e9 || S.liquidations>0) el.empireTab.classList.remove('locked');
  }
  bind();
  renderAll();
  if(pendingOffline){
    const o=pendingOffline; pendingOffline=null;
    const mins=Math.floor(o.el/60);
    setTimeout(()=>toast('While away ('+mins+' min) you earned '+money(o.gained,S.settings.short)+'.', 4000), 500);
  }
  setInterval(tick, TICK_MS);
  setInterval(renderActive, 500);
  setInterval(save, SAVE_EVERY);
}
document.addEventListener('DOMContentLoaded', boot);
})();
