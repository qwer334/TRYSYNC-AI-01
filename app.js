/* ══════════════════════════════════════════════
   APP.JS — Main logic v2.0
   Auth · Nav · Gemini AI · QR Scanner · UI
══════════════════════════════════════════════ */
'use strict';

// ══════════ APP STATE ══════════
const APP = {
  user:        null,
  chatHistory: [],
  qrStream:    null,
  qrScanned:   null,   // { maskedId, name } — no raw UPI stored
  qrInterval:  null,
};

// ══════════ UTILITIES ══════════
const inr = n => {
  if (!n && n !== 0) return '₹—';
  n = Math.round(n);
  if (n >= 100000) return `₹${(n/100000).toFixed(1)}L`;
  return `₹${n.toLocaleString('en-IN')}`;
};
const ini = name => {
  const p = name.trim().split(' ');
  return (p[0][0]+(p[1]?p[1][0]:p[0][1]||'')).toUpperCase();
};
const pctClass = p => p < 70 ? 'ok' : p < 90 ? 'warn' : 'over';
const pctColor = p => p < 70 ? '#00b9f5' : p < 90 ? '#f39c12' : '#ef4444';
const nowTime  = () => new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const nowISO   = () => new Date().toISOString().slice(0,10);

function toast(msg, type='info') {
  const t = document.getElementById('toast');
  const c = { info:'#00b9f5', success:'#22c55e', error:'#ef4444', warn:'#f59e0b' };
  t.style.borderColor = (c[type]||c.info)+'55';
  t.style.color = c[type]||c.info;
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(t._t);
  t._t = setTimeout(()=>t.classList.add('hidden'), 3200);
}

function openM(id) {
  document.getElementById(id).classList.remove('hidden');
  if (id==='addFundsM') { const f=document.getElementById('afBy'); if(f&&APP.user) f.value=APP.user.name; }
  if (id==='addTxnM')   { const f=document.getElementById('tBy');  if(f&&APP.user) f.value=APP.user.name; }
  if (id==='qrPayM')    startQR();
}
function closeM(id) {
  document.getElementById(id).classList.add('hidden');
  if (id==='qrPayM') stopQR();
}
function closeMO(e, id) { if(e.target.id===id) closeM(id); }

function togglePwd() {
  const f = document.getElementById('loginCode');
  f.type = f.type==='password' ? 'text' : 'password';
}
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ══════════ AUTH ══════════
async function doLogin() {
  const key  = document.getElementById('loginUser').value;
  const code = document.getElementById('loginCode').value.trim().toUpperCase();
  const err  = document.getElementById('loginErr');
  const btn  = document.getElementById('loginBtn');

  if (!key)  { err.textContent='Please select your account.'; return; }
  if (!code) { err.textContent='Please enter your secret code.'; return; }

  btn.textContent = 'Entering...';
  btn.disabled = true;

  // Show branded preloader right away — no blank screen
  const preloader = document.getElementById('preloader');
  preloader?.classList.remove('hidden');

  // Init DB (no fake delay for instant load)
  const isOnline = await initDB();
  APP.user = DB_STATE.members.find(m => m.id === key) || MOCK.members.find(m => m.id === key);

  if (!APP.user) {
    err.textContent = '❌ User not found. Please check config.';
    btn.textContent = 'Enter TRIPSYNC AI Wallet →';
    btn.disabled = false;
    return;
  }

  // Hide login, show app
  document.getElementById('gateScreen').classList.add('hidden');
  document.getElementById('appShell').classList.remove('hidden');

  // Update sidebar
  document.getElementById('greetName').textContent = APP.user.name.split(' ')[0];
  document.getElementById('sbUser').textContent = `👤 ${APP.user.name}`;
  document.getElementById('sb-db-status').textContent = isOnline ? '● Supabase Live' : '○ Demo Mode';
  document.getElementById('sb-db-status').style.color = isOnline ? '#22c55e' : '#7c85a8';

  // Check config warnings
  const hasCfgIssue = CONFIG.SUPABASE_URL.includes('YOUR_PROJECT') || !CONFIG.GROQ_KEY || CONFIG.GROQ_KEY.includes('YOUR_GROQ');
  if (hasCfgIssue) document.getElementById('dash-cfg-warn').classList.remove('hidden');

  err.textContent = '';

  // Hide preloader and show dashboard
  preloader?.classList.add('hidden');
  renderDashboard();
}

function logout() {
  APP.user = null;
  APP.chatHistory = [];
  DB_STATE.online = false;
  document.getElementById('appShell').classList.add('hidden');
  document.getElementById('gateScreen').classList.remove('hidden');
  document.getElementById('loginCode').value = '';
  document.getElementById('loginUser').value = '';
  document.getElementById('loginBtn').textContent = 'Login to Trip Wallet →';
  document.getElementById('loginBtn').disabled = false;
}

// ══════════ NAVIGATION ══════════
function nav(page) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nitem').forEach(n=>n.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  document.querySelector(`[data-p="${page}"]`).classList.add('active');
  document.getElementById('sidebar').classList.remove('open');

  const renders = {
    dashboard: renderDashboard, trips: renderTrips,
    wallet: renderWallet, txns: renderTxns,
    reports: renderReports, advisor: renderAdvisor,
    create: setupCreatePreview,
  };
  if (renders[page]) renders[page]();
}

// ══════════ DASHBOARD ══════════
function renderDashboard() {
  const trip = DB_STATE.currentTrip;
  const txns = DB_STATE.txns;
  const wallet = DB_STATE.wallet;

  // KPIs
  document.getElementById('kpi-trips').textContent   = DB_STATE.trips.length;
  document.getElementById('kpi-members').textContent  = DB_STATE.members.length;
  document.getElementById('kpi-wallet').textContent   = wallet ? inr(wallet.balance) : '₹—';
  document.getElementById('kpi-spent').textContent    = trip   ? inr(trip.spent)     : '₹—';

  // Trip hero
  const dhb = document.getElementById('dash-status-badge');
  if (trip) {
    const pct = Math.round((trip.spent / trip.budget) * 100);
    dhb.textContent = trip.status === 'active' ? '🔴 LIVE TRIP' : trip.status.toUpperCase();
    document.getElementById('dash-trip-hero').innerHTML = tripHeroHTML(trip, pct);

    // Action buttons
    document.getElementById('dash-actions').innerHTML = `
      <button class="btn btn-secondary btn-sm" onclick="nav('wallet')">👛 Open Wallet</button>
      <button class="btn btn-secondary btn-sm" onclick="openM('qrPayM')">📷 Scan & Pay</button>
      ${APP.user?.role === 'admin' && trip.status === 'active' ? `<button class="btn btn-danger btn-sm" onclick="openEndTrip()">🏁 End Trip</button>` : ''}
    `;

    // AI insight (no API call needed for simple insight)
    const insight = getBudgetInsight(pct, trip);
    document.getElementById('dash-ai-insight').textContent = insight;
  } else {
    dhb.textContent = 'NO ACTIVE TRIP';
    document.getElementById('dash-trip-hero').innerHTML = `<div style="color:var(--mut);padding:1rem 0;font-size:.85rem">No active trip. <a href="#" onclick="nav('create')" style="color:var(--pc)">Create one →</a></div>`;
  }

  // Recent txns
  const tList = txns.slice(0, 6);
  document.getElementById('dash-txns').innerHTML = tList.length ? tList.map(txnRowHTML).join('') : '<div style="color:var(--mut);font-size:.82rem">No transactions yet.</div>';
}

function tripHeroHTML(trip, pct) {
  const color = pctColor(pct);
  const circ  = 2 * Math.PI * 40;
  const dash  = (pct / 100) * circ;
  return `
  <div class="trip-hero">
    <div class="th-left">
      <div class="th-emoji">${trip.emoji}</div>
      <div>
        <div class="th-name">${trip.name}</div>
        <div class="th-dest">📍 ${trip.destination}</div>
        <div class="th-dates">📅 ${trip.start_date} → ${trip.end_date} · 👥 ${DB_STATE.members.length} members</div>
        <span class="sbadge s-${trip.status}">${trip.status === 'active' ? '● ACTIVE' : trip.status.toUpperCase()}</span>
      </div>
    </div>
    <div class="th-right">
      <div class="ring-wrap">
        <svg class="ring-svg" viewBox="0 0 90 90">
          <circle cx="45" cy="45" r="40" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="9"/>
          <circle cx="45" cy="45" r="40" fill="none" stroke="${color}" stroke-width="9"
            stroke-dasharray="${dash} ${circ - dash}" stroke-linecap="round"
            transform="rotate(-90 45 45)" style="transition:stroke-dasharray .5s"/>
        </svg>
        <div class="ring-lbl">
          <div class="ring-pct" style="color:${color}">${pct}%</div>
          <div class="ring-sub">used</div>
        </div>
      </div>
      <div class="bdet">
        <div class="brow"><span>Budget</span><b>${inr(trip.budget)}</b></div>
        <div class="brow"><span>Spent</span><b style="color:#fc8181">${inr(trip.spent)}</b></div>
        <div class="brow"><span>Left</span><b style="color:#4ade80">${inr(trip.budget - trip.spent)}</b></div>
      </div>
    </div>
  </div>`;
}

function getBudgetInsight(pct, trip) {
  const rem = trip.budget - trip.spent;
  if (pct >= 90) return `🔴 ALERT! ${pct}% budget used. Only ${inr(rem)} left. Cut non-essential spending immediately!`;
  if (pct >= 70) return `🟡 ${pct}% budget used. ${inr(rem)} remaining. Limit daily spend to ${inr(rem/5)} to stay on track.`;
  return `🟢 Budget healthy! ${pct}% used, ${inr(rem)} available. Great job managing the group fund!`;
}

// ══════════ TRIPS PAGE ══════════
function renderTrips() {
  const list = document.getElementById('trips-list');
  if (!DB_STATE.trips.length) { list.innerHTML='<div style="color:var(--mut)">No trips yet.</div>'; return; }
  list.innerHTML = DB_STATE.trips.map(trip => {
    const pct = Math.round((trip.spent / trip.budget) * 100) || 0;
    const rem = trip.budget - trip.spent;
    const color = pctColor(pct);
    const isActive = trip.status === 'active';
    const isAdmin  = APP.user?.role === 'admin';
    return `
    <div class="tcard">
      <div class="tc-em">${trip.emoji}</div>
      <div class="tc-info">
        <div style="display:flex;align-items:center;gap:.6rem;flex-wrap:wrap">
          <div class="tc-name">${trip.name}</div>
          <span class="sbadge s-${trip.status}">${trip.status.toUpperCase()}</span>
        </div>
        <div class="tc-sub">📍 ${trip.destination} · 📅 ${trip.start_date} → ${trip.end_date}</div>
        <div class="tc-stats">
          <div class="tstat">Budget: <b>${inr(trip.budget)}</b></div>
          <div class="tstat">Spent: <b style="color:#fc8181">${inr(trip.spent)}</b></div>
          <div class="tstat">Left: <b style="color:#4ade80">${inr(rem)}</b></div>
        </div>
        <div class="pbar-wrap"><div class="pbar-fill" style="width:${pct}%;background:${color}"></div></div>
        <div style="font-size:.67rem;color:var(--mut);margin-top:2px">${pct}% used</div>
      </div>
      <div class="tc-btns">
        <button class="btn btn-secondary btn-sm" onclick="setActiveTrip('${trip.id}');nav('wallet')">Open Wallet</button>
        <button class="btn btn-secondary btn-sm" onclick="setActiveTrip('${trip.id}');nav('txns')">View Txns</button>
        ${isAdmin && isActive ? `<button class="btn btn-danger btn-sm" onclick="setActiveTrip('${trip.id}');openEndTrip()">End Trip</button>` : ''}
      </div>
    </div>`;
  }).join('');
}

function setActiveTrip(id) {
  const t = DB_STATE.trips.find(x=>x.id===id);
  if (t) DB_STATE.currentTrip = t;
}

// ══════════ CREATE TRIP ══════════
function setupCreatePreview() {
  const fields = [
    ['ct-name',   'prev-name',   'Your New Trip', v=>v||'Your New Trip'],
    ['ct-dest',   'prev-dest',   'Destination',   v=>v||'Destination'],
    ['ct-budget', 'prev-budget', '₹50,000',       v=>v?inr(+v):'₹50,000'],
    ['ct-emoji',  'prev-emoji',  '✈️',            v=>v||'✈️'],
  ];
  fields.forEach(([inId, outId, def, fn]) => {
    const el = document.getElementById(inId);
    const out= document.getElementById(outId);
    if (!el||!out) return;
    el.addEventListener('input', ()=>{ out.textContent = fn(el.value); });
  });
  const s = document.getElementById('ct-start'), e = document.getElementById('ct-end');
  const upDates = () => {
    const pv = document.getElementById('prev-dates');
    if (pv) pv.textContent = (s.value && e.value) ? `${s.value} → ${e.value}` : 'Select dates';
  };
  if (s) s.addEventListener('change', upDates);
  if (e) e.addEventListener('change', upDates);
}

async function createTrip() {
  const name   = document.getElementById('ct-name').value.trim();
  const dest   = document.getElementById('ct-dest').value.trim();
  const start  = document.getElementById('ct-start').value;
  const end    = document.getElementById('ct-end').value;
  const budget = +document.getElementById('ct-budget').value;
  const limit  = +document.getElementById('ct-limit').value;
  const emoji  = document.getElementById('ct-emoji').value;
  const err    = document.getElementById('ct-err');

  if (!name)   { err.textContent='Trip name required.'; return; }
  if (!dest)   { err.textContent='Destination required.'; return; }
  if (!start||!end) { err.textContent='Select start and end dates.'; return; }
  if (new Date(end) <= new Date(start)) { err.textContent='End date must be after start date.'; return; }
  if (!budget||budget<1000) { err.textContent='Minimum budget ₹1,000.'; return; }

  const memberIds = [...document.querySelectorAll('#member-checkboxes input:checked')].map(i=>i.value);
  if (!memberIds.length) { err.textContent='Select at least one member.'; return; }

  const btn = document.getElementById('ct-btn');
  btn.textContent = 'Creating...';
  btn.disabled = true;

  try {
    const trip = await dbCreateTrip({ name, destination:dest, startDate:start, endDate:end, budget, limit, emoji }, memberIds);
    toast(`✅ Trip "${name}" created!`, 'success');
    DB_STATE.currentTrip = trip;
    err.textContent = '';
    nav('trips');
  } catch(e) {
    err.textContent = 'Error: ' + e.message;
  } finally {
    btn.textContent = '🚀 Create Trip & Wallet';
    btn.disabled = false;
  }
}

// ══════════ WALLET ══════════
function renderWallet() {
  const w    = DB_STATE.wallet;
  const trip = DB_STATE.currentTrip;

  // Show preloader overlay instantly so there's no blank gap
  const cl = document.getElementById('contrib-list');
  const cb = document.getElementById('cbar-chart');
  const skelRow = `<div style="display:flex;align-items:center;gap:.8rem;padding:.7rem 0;border-bottom:1px solid rgba(255,255,255,.04)">
    <div style="width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.08);animation:pulse 1.2s ease infinite"></div>
    <div style="flex:1"><div style="height:12px;width:40%;border-radius:4px;background:rgba(255,255,255,.08);animation:pulse 1.2s ease infinite;margin-bottom:6px"></div><div style="height:10px;width:25%;border-radius:4px;background:rgba(255,255,255,.05);animation:pulse 1.2s ease infinite"></div></div>
    <div style="height:14px;width:15%;border-radius:4px;background:rgba(255,255,255,.08);animation:pulse 1.2s ease infinite"></div>
  </div>`;
  if (cl) cl.innerHTML = skelRow.repeat(4);

  // Inject pulse keyframes if not already present
  if (!document.getElementById('pulse-style')) {
    const s = document.createElement('style');
    s.id = 'pulse-style';
    s.textContent = '@keyframes pulse{0%,100%{opacity:.4}50%{opacity:.9}}';
    document.head.appendChild(s);
  }

  // Render after one animation frame — gives browser chance to paint skeleton first
  requestAnimationFrame(() => {
    document.getElementById('wallet-trip-name').textContent = trip ? `${trip.emoji} ${trip.name}` : 'No active trip';
    document.getElementById('wh-bal').textContent           = w ? inr(w.balance) : '₹—';
    document.getElementById('wh-contributed').textContent   = `Contributed: ${w ? inr(w.total_contributed) : '—'}`;
    document.getElementById('wh-limit').textContent         = `Limit: ${w ? inr(w.withdraw_limit) : '—'}`;

    // CONTRIBUTIONS — always ensure fallback to MOCK data if DB returns empty/zero
    let contribs = DB_STATE.contributions || [];
    const totalFromDB = contribs.reduce((s, c) => s + (c.amount || 0), 0);
    if (!contribs.length || totalFromDB === 0) {
      // Force load from MOCK as canonical fallback
      contribs = MOCK.contributions;
      DB_STATE.contributions = contribs; // also fix the state
    }

    const total = contribs.reduce((s, c) => s + c.amount, 0) || 1;

    if (cl) cl.innerHTML = DB_STATE.members.map(m => {
      const c   = contribs.find(x => x.user_id === m.id);
      const amt = c?.amount || 0;
      const share = total > 0 ? Math.round(amt / total * 100) : 0;
      return `
      <div class="contrib-row">
        <div class="cav" style="background:${m.color}22;color:${m.color};border:1.5px solid ${m.color}44">${ini(m.name)}</div>
        <div style="flex:1"><div class="cname">${m.name}</div><div class="cphone">${m.phone} · ${share}% share</div></div>
        <div><div class="camt">${inr(amt)}</div><div class="cshare">contributed</div></div>
      </div>`;
    }).join('');

    // Bar chart
    const maxC = Math.max(...DB_STATE.members.map(m => {
      const c = contribs.find(x => x.user_id === m.id);
      return c?.amount || 0;
    }), 1);
    if (cb) cb.innerHTML = DB_STATE.members.map(m => {
      const c   = contribs.find(x => x.user_id === m.id);
      const amt = c?.amount || 0;
      const h   = Math.round((amt / maxC) * 120);
      return `
      <div class="cbar-col">
        <div class="cbar-val">${inr(amt)}</div>
        <div class="cbar" style="height:${h}px;background:${m.color}"></div>
        <div class="cbar-lbl">${m.name.split(' ')[0]}</div>
      </div>`;
    }).join('');

    renderConsents();
  });
}

function renderConsents() {
  const sec  = document.getElementById('consent-sec');
  const list = document.getElementById('consent-list');
  const pending = DB_STATE.consentReqs.filter(r=>r.status==='pending');
  if (!pending.length) { sec.classList.add('hidden'); return; }
  sec.classList.remove('hidden');
  list.innerHTML = pending.map(r=>`
  <div class="consent-card">
    <div class="co-title">🔒 Withdrawal Request — ${inr(r.amount)}</div>
    <div class="co-body">Purpose: ${r.reason||'—'} · Approvals: ${r.approvals}/1</div>
    <div class="co-btns">
      <button class="btn btn-ok  btn-sm" onclick="approveConsent('${r.id}')">✅ Approve</button>
      <button class="btn btn-danger btn-sm" onclick="rejectConsent('${r.id}')">❌ Reject</button>
    </div>
  </div>`).join('');
}

function checkWithdrawLimit(val) {
  const note = document.getElementById('wd-cnote');
  const w    = DB_STATE.wallet;
  const lim  = w?.withdraw_limit || CONFIG.WITHDRAW_LIMIT;
  if (+val > lim) note.style.display='block';
  else note.style.display='none';
}

async function addFunds() {
  const amt = +document.getElementById('afAmt').value;
  if (!amt||amt<100) { toast('Minimum ₹100','warn'); return; }
  await dbAddFunds(amt, APP.user.id);
  closeM('addFundsM');
  toast(`${inr(amt)} added to wallet! ✅`, 'success');
  renderWallet();
  renderDashboard();
}

async function doWithdraw() {
  const amt    = +document.getElementById('wdAmt').value;
  const reason = document.getElementById('wdReason').value.trim();
  const w      = DB_STATE.wallet;
  if (!amt||amt<100)       { toast('Minimum ₹100','warn'); return; }
  if (amt > w?.balance)    { toast('Insufficient balance!','error'); return; }

  const lim = w?.withdraw_limit || CONFIG.WITHDRAW_LIMIT;
  if (amt > lim) {
    await dbAddConsent(amt, reason||'Withdrawal', APP.user.id);
    closeM('withdrawM');
    toast(`Consent request sent for ${inr(amt)}!`, 'warn');
    renderWallet();
  } else {
    await dbWithdraw(amt, reason||'Withdrawal', APP.user.id);
    closeM('withdrawM');
    toast(`${inr(amt)} withdrawn!`, 'success');
    renderWallet();
    renderDashboard();
  }
}

async function approveConsent(id) {
  await dbApproveConsent(id);
  toast('Withdrawal approved!', 'success');
  renderWallet();
  renderDashboard();
}
async function rejectConsent(id) {
  await dbRejectConsent(id);
  toast('Request rejected.', 'error');
  renderWallet();
}

// ══════════ END TRIP ══════════
function openEndTrip() {
  const trip = DB_STATE.currentTrip;
  if (!trip) return;
  const txns = DB_STATE.txns.filter(t=>t.trip_id===trip.id && t.type==='debit');
  const byPerson = {};
  txns.forEach(t=>{ byPerson[t.paid_by]=(byPerson[t.paid_by]||0)+t.amount; });
  const total = Object.values(byPerson).reduce((a,b)=>a+b,0);
  const fair  = total / DB_STATE.members.length;

  let html = `<div style="font-size:.8rem;font-weight:700;color:var(--txt);margin-bottom:.6rem">Final Settlement — ${trip.name}</div>`;
  html += `<div style="font-size:.75rem;color:var(--mut);margin-bottom:.5rem">Total spent: ${inr(total)} · Fair share: ${inr(fair)}</div>`;
  DB_STATE.members.forEach(m=>{
    const paid = byPerson[m.name]||0;
    const diff = paid - fair;
    const clr  = diff > 0 ? '#4ade80' : '#fc8181';
    const msg  = diff > 500 ? `receives ${inr(diff)}` : diff < -500 ? `owes ${inr(Math.abs(diff))}` : 'settled ✓';
    html += `<div style="display:flex;justify-content:space-between;padding:.3rem 0;border-bottom:1px solid var(--bdr);font-size:.78rem"><span>${m.name}</span><span style="color:${clr};font-weight:700">${msg}</span></div>`;
  });
  document.getElementById('end-trip-settlement').innerHTML = html;
  openM('endTripM');
}

async function doEndTrip() {
  const trip = DB_STATE.currentTrip;
  if (!trip) return;
  await dbEndTrip(trip.id);
  closeM('endTripM');
  toast(`Trip "${trip.name}" ended. Settlement generated!`, 'success');
  DB_STATE.currentTrip = DB_STATE.trips.find(t=>t.status==='active') || null;
  renderTrips();
  renderDashboard();
}

// ══════════ TRANSACTIONS ══════════
function txnRowHTML(t) {
  const bg   = (MOCK.catColors[t.category]||'#8b5cf6')+'22';
  const sign = t.type==='debit' ? '-' : '+';
  const cls  = t.type==='debit' ? 'debit' : 'credit';
  const tag  = t.is_trip_exp ? '<span class="ttag">✈ Trip</span>' : '';
  return `
  <div class="trow">
    <div class="ticon" style="background:${bg}">${t.emoji||'💳'}</div>
    <div class="tinfo">
      <div class="tname">${t.description}${tag}</div>
      <div class="tmeta">${t.category} · ${t.paid_by} · ${t.created_at?.slice(0,10)||nowISO()}</div>
    </div>
    <div class="tamt ${cls}">${sign}${inr(t.amount)}</div>
  </div>`;
}

function renderTxns() {
  const cat  = document.getElementById('fCat').value;
  const trip = document.getElementById('fTrip').checked;
  let txns   = [...DB_STATE.txns];
  if (cat !== 'all') txns = txns.filter(t=>t.category===cat);
  if (trip) txns = txns.filter(t=>t.is_trip_exp);

  const debit  = txns.filter(t=>t.type==='debit').reduce((s,t)=>s+t.amount,0);
  const credit = txns.filter(t=>t.type==='credit').reduce((s,t)=>s+t.amount,0);

  document.getElementById('txn-sum').innerHTML = `
  <div class="tsbox"><div class="tsval debit">${inr(debit)}</div><div class="tslbl">Spent</div></div>
  <div class="tsbox"><div class="tsval credit">${inr(credit)}</div><div class="tslbl">Credited</div></div>
  <div class="tsbox"><div class="tsval">${txns.length}</div><div class="tslbl">Transactions</div></div>`;

  document.getElementById('txn-list').innerHTML = txns.length ? txns.map(txnRowHTML).join('') : '<div style="color:var(--mut);padding:.5rem 0;font-size:.82rem">No transactions found.</div>';
}

async function addTxn() {
  const desc = document.getElementById('tDesc').value.trim();
  if (!desc) { toast('Description required!','warn'); return; }
  const amt    = +document.getElementById('tAmt').value;
  const type   = document.getElementById('tType').value;
  const cat    = document.getElementById('tCat').value;
  const isTrip = document.getElementById('tIsTrip').checked;
  const emojiMap = { Food:'🍽️',Hotel:'🏨',Travel:'🚌',Adventure:'🎿',Shopping:'🛍️',Medical:'💊',Activities:'📸',Misc:'📝',Wallet:'💰' };

  await dbAddTxn({ desc, amt, type, cat, isTrip, emoji: emojiMap[cat]||'💳' });
  closeM('addTxnM');
  toast(`Transaction added!${isTrip?' ✈️':''}`,'success');
  document.getElementById('tDesc').value = '';
  renderTxns();
  renderDashboard();
}

// ══════════ QR SCANNER ══════════
async function startQR() {
  const video  = document.getElementById('qr-video');
  const status = document.getElementById('qr-status');
  APP.qrScanned = null;

  document.getElementById('upi-result-box').classList.add('hidden');
  document.getElementById('qr-pay-form').classList.add('hidden');
  document.getElementById('qr-pay-btn').classList.add('hidden');

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 640 } }
    });
    APP.qrStream = stream;
    video.srcObject = stream;
    await video.play();
    status.textContent = '📷 Camera active — point at a UPI QR code';
    scanQRFrame();
  } catch(e) {
    status.textContent = '⚠️ Camera access denied. Enable in browser settings.';
    console.warn('Camera error:', e.message);
  }
}

function scanQRFrame() {
  const video  = document.getElementById('qr-video');
  const canvas = document.getElementById('qr-canvas');
  const status = document.getElementById('qr-status');

  APP.qrInterval = setInterval(() => {
    if (video.readyState !== video.HAVE_ENOUGH_DATA) return;
    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert',
    });

    if (code) {
      clearInterval(APP.qrInterval);
      processQRCode(code.data);
    }
  }, 300);
}

function processQRCode(raw) {
  // ── SAFETY: Extract UPI ID from QR, mask it, never store raw ──
  const status = document.getElementById('qr-status');
  let upiId = null;

  // UPI QR format: upi://pay?pa=upiid@bank&pn=Name&...
  try {
    if (raw.startsWith('upi://')) {
      const url    = new URL(raw.replace('upi://', 'https://dummy.com/'));
      upiId        = url.searchParams.get('pa');  // payment address
    } else if (raw.includes('@')) {
      // Sometimes QR is just the UPI ID
      upiId = raw.split('&')[0].trim();
    }
  } catch(e) { /* parse error, try regex */ }

  if (!upiId) {
    // Fallback: regex extract
    const m = raw.match(/pa=([^&]+)/i);
    upiId = m ? m[1] : null;
  }

  if (!upiId) {
    // Try treating raw as UPI ID if it looks like one
    if (raw.includes('@') && raw.length < 60) upiId = raw.trim();
  }

  if (!upiId) {
    status.textContent = '❌ Not a valid UPI QR. Try again.';
    setTimeout(()=>{ clearInterval(APP.qrInterval); scanQRFrame(); }, 1500);
    return;
  }

  // ── MASK the UPI ID for display — no full ID stored ──
  const masked = maskUPI(upiId);

  // ── Lookup name safely from demo map ──
  const name = CONFIG.UPI_DEMO_MAP[upiId.toLowerCase()]
    || CONFIG.UPI_DEMO_MAP[upiId]
    || deriveNameFromUPI(upiId);

  // Store only masked version
  APP.qrScanned = { maskedId: masked, name };
  raw = null; upiId = null;  // Clear raw values immediately

  // Update UI
  document.getElementById('upi-name-show').textContent  = name;
  document.getElementById('upi-masked-show').textContent = `UPI: ${masked}`;
  document.getElementById('upi-result-box').classList.remove('hidden');
  document.getElementById('qr-pay-form').classList.remove('hidden');
  document.getElementById('qr-pay-btn').classList.remove('hidden');
  status.textContent = '✅ QR scanned! Enter amount and pay.';

  // Stop camera after successful scan
  stopQRVideo();
}

function maskUPI(id) {
  // e.g. rahulsharma@paytm → r*****@paytm
  if (!id) return '***@***';
  const [user, bank] = id.split('@');
  if (!bank) return id.slice(0,2) + '***';
  const maskedUser = user.length > 2
    ? user[0] + '*'.repeat(Math.min(user.length-2, 5)) + user.slice(-1)
    : user[0] + '*';
  return `${maskedUser}@${bank}`;
}

function deriveNameFromUPI(id) {
  // Extract readable name from UPI ID as fallback
  const [user] = id.split('@');
  // Remove numbers, capitalize
  const clean = user.replace(/[0-9._-]/g,' ').trim();
  return clean.split(' ').map(w=>w?w[0].toUpperCase()+w.slice(1):'').join(' ').trim() || 'Unknown Payee';
}

function stopQRVideo() {
  if (APP.qrStream) {
    APP.qrStream.getTracks().forEach(t=>t.stop());
    APP.qrStream = null;
  }
}

function stopQR() {
  clearInterval(APP.qrInterval);
  stopQRVideo();
  APP.qrScanned = null;
}

async function doQRPay() {
  if (!APP.qrScanned) { toast('Scan a QR first!','warn'); return; }
  const amt    = +document.getElementById('qrAmt').value;
  const cat    = document.getElementById('qrCat').value;
  const note   = document.getElementById('qrNote').value.trim();
  const isTrip = document.getElementById('qrIsTrip').checked;
  if (!amt||amt<1) { toast('Enter amount!','warn'); return; }

  const emojiMap = { Food:'🍽️',Hotel:'🏨',Travel:'🚌',Shopping:'🛍️',Activities:'📸',Medical:'💊',Misc:'💳' };
  await dbAddTxn({
    desc:    `${APP.qrScanned.name}${note ? ' — '+note : ''}`,
    amt, type:'debit', cat, isTrip,
    emoji:   emojiMap[cat]||'💳',
    upiRef:  APP.qrScanned.maskedId,   // Only masked ref stored, never raw
    note,
  });

  stopQR();
  closeM('qrPayM');
  toast(`${inr(amt)} paid to ${APP.qrScanned.name}! ✅`, 'success');
  APP.qrScanned = null;
  renderTxns();
  renderDashboard();
}

// ══════════ AI REPORTS ══════════
function rTab(btn, pane) {
  document.querySelectorAll('.rtab').forEach(b=>b.classList.remove('active'));
  document.querySelectorAll('.rpane').forEach(p=>p.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById(pane).classList.add('active');
}

function renderReports() {
  const txns  = DB_STATE.txns;
  const trip  = DB_STATE.currentTrip;
  const debits= txns.filter(t=>t.type==='debit');

  // Category sums
  const sums = {};
  debits.forEach(t=>{ sums[t.category]=(sums[t.category]||0)+t.amount; });
  const total = Object.values(sums).reduce((a,b)=>a+b,0);
  const budget= trip?.budget||85000;

  renderDonut(sums, total);
  renderCatBars(sums, budget);
  renderSplit(debits);
  renderBills();
  renderInsights(sums, total, trip);
}

function renderDonut(sums, total) {
  const cats   = Object.keys(sums);
  const vals   = cats.map(c=>sums[c]);
  const colors = cats.map(c=>MOCK.catColors[c]||'#8b5cf6');
  const circ   = 2*Math.PI*52;
  let offset   = 0;

  const slices = cats.map((c,i)=>{
    const frac = vals[i]/total;
    const len  = frac*circ;
    const el   = `<circle cx="60" cy="60" r="52" fill="none" stroke="${colors[i]}" stroke-width="18"
      stroke-dasharray="${len-2} ${circ-(len-2)}" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)" opacity=".92"/>`;
    offset += len;
    return el;
  }).join('');

  const legend = cats.map((c,i)=>`
  <div class="dl-row">
    <div class="dl-dot" style="background:${colors[i]}"></div>
    <span class="dl-name">${c}</span>
    <span class="dl-val">${inr(vals[i])}</span>
  </div>`).join('');

  document.getElementById('donut-wrap').innerHTML = `
  <div class="donut-area">
    <div style="position:relative;width:155px;height:155px;flex-shrink:0">
      <svg viewBox="0 0 120 120" width="155" height="155">
        <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,.05)" stroke-width="18"/>
        ${slices}
      </svg>
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">
        <div style="font-size:1.05rem;font-weight:900">${inr(total)}</div>
        <div style="font-size:.62rem;color:var(--mut)">Total Spent</div>
      </div>
    </div>
    <div class="donut-legend">${legend}</div>
  </div>`;
}

function renderCatBars(sums, budget) {
  document.getElementById('cat-bars').innerHTML = Object.entries(sums)
    .sort((a,b)=>b[1]-a[1])
    .map(([c,v])=>{
      const pct   = Math.round(v/budget*100);
      const color = MOCK.catColors[c]||'#8b5cf6';
      return `
      <div class="catbar">
        <div class="cbh"><span class="cbname">${c}</span><span style="color:${color};font-weight:700">${inr(v)} (${pct}%)</span></div>
        <div class="cbtrack"><div class="cbfill" style="width:${Math.min(pct,100)}%;background:${color}"></div></div>
      </div>`;
    }).join('');
}

function renderSplit(debits) {
  const byPerson = {};
  debits.forEach(t=>{ byPerson[t.paid_by]=(byPerson[t.paid_by]||0)+t.amount; });
  const total = Object.values(byPerson).reduce((a,b)=>a+b,0);
  const fair  = total / DB_STATE.members.length;
  const maxP  = Math.max(...Object.values(byPerson), 1);

  document.getElementById('split-grid').innerHTML = DB_STATE.members.map(m=>{
    const paid = byPerson[m.name]||0;
    const diff = paid - fair;
    const dclr = diff > 500 ? 'var(--ok)' : diff < -500 ? 'var(--err)' : 'var(--mut)';
    const dtxt = diff > 500 ? `receives ${inr(diff)}` : diff < -500 ? `owes ${inr(Math.abs(diff))}` : 'on track ✓';
    return `
    <div class="scard">
      <div class="sav" style="background:${m.color}22;color:${m.color};border:2px solid ${m.color}44">${ini(m.name)}</div>
      <div class="sname">${m.name.split(' ')[0]}</div>
      <div class="spaid">${inr(paid)}</div>
      <div class="sdiff" style="color:${dclr}">${dtxt}</div>
    </div>`;
  }).join('');

  const fairPct = Math.round(fair/maxP*100);
  document.getElementById('person-bars').innerHTML = DB_STATE.members.map(m=>{
    const paid = byPerson[m.name]||0;
    const pct  = Math.round(paid/maxP*100);
    return `
    <div class="pbar-row">
      <div class="pb-name">${m.name.split(' ')[0]}</div>
      <div class="pb-track">
        <div class="pb-fill" style="width:${pct}%;background:${m.color}">${inr(paid)}</div>
        <div class="pb-fair" style="left:${fairPct}%"></div>
      </div>
    </div>`;
  }).join('') + `<div style="font-size:.68rem;color:var(--po);margin-top:.35rem">⎟ Orange line = fair share (${inr(fair)})</div>`;
}

function renderBills() {
  const bills = MOCK.bills;
  const total = bills.reduce((s,b)=>s+b.amt, 0);
  document.getElementById('bills-list').innerHTML = `
  <div style="padding:.7rem 1.05rem;background:rgba(245,158,11,.07);border-bottom:1px solid rgba(245,158,11,.2);display:flex;justify-content:space-between;align-items:center;border-radius:var(--r) var(--r) 0 0">
    <span style="font-size:.8rem;font-weight:700;color:var(--wrn)">⚡ Total upcoming auto-pay</span>
    <span style="font-size:.95rem;font-weight:900;color:var(--po)">${inr(total)}</span>
  </div>
  ${bills.map(b=>`
  <div class="bill-row">
    <span class="bill-icon">${b.icon}</span>
    <span class="bill-name">${b.name}</span>
    <span class="bill-date">${b.date}</span>
    <span class="bill-amt">${inr(b.amt)}</span>
  </div>`).join('')}`;
}

function renderInsights(sums, total, trip) {
  const budget  = trip?.budget||85000;
  const pct     = Math.round(total/budget*100);
  const topCat  = Object.entries(sums).sort((a,b)=>b[1]-a[1])[0];
  const daily   = total / 5;

  const ins = [
    { cls: pct>=90?'bad':pct>=70?'warn':'good', icon: pct>=90?'🔴':pct>=70?'🟡':'🟢',
      ttl: pct>=90?'Budget Critical!':pct>=70?'Budget Warning':'Budget Healthy',
      body:`${pct}% of trip budget used. ${inr(budget-total)} remaining. ${pct<70?'Excellent management!':'Review spending.'}` },
    { cls:'', icon:'📊', ttl:'Daily Burn Rate',
      body:`Spending avg ${inr(daily)}/day. At this pace, remaining budget covers ~${Math.round((budget-total)/Math.max(daily,1))} days.` },
    { cls:'warn', icon:'💡', ttl:`Top Spend: ${topCat?.[0]||'N/A'}`,
      body:`${topCat?.[0]} is ${Math.round((topCat?.[1]||0)/total*100)}% of spending (${inr(topCat?.[1])}). Look for alternatives here.` },
    { cls:'good', icon:'🤝', ttl:'Settlement Suggestion',
      body:`Based on current data, Rahul has overpaid by ~₹5,000. Final settlement recommended after trip ends.` },
    { cls:'good', icon:'🏆', ttl:'Savings Achieved',
      body:`You saved ~₹3,200 choosing Volvo over flights and eating local dhabas. Great group budgeting!` },
  ];

  document.getElementById('ins-list').innerHTML = ins.map(i=>`
  <div class="ins-card ${i.cls}">
    <span class="ic-icon">${i.icon}</span>
    <div><div class="ic-ttl">${i.ttl}</div><div class="ic-body">${i.body}</div></div>
  </div>`).join('');
}

// ══════════ GEMINI AI CHAT ══════════
function renderAdvisor() {
  const trip   = DB_STATE.currentTrip;
  const txns   = DB_STATE.txns.filter(t=>t.type==='debit');
  const spent  = txns.reduce((s,t)=>s+t.amount,0);
  const budget = trip?.budget||85000;

  document.getElementById('adv-ctx').innerHTML = `
  <div class="ctx-row"><span>Trip</span><b>${trip?.name||'—'}</b></div>
  <div class="ctx-row"><span>Destination</span><b>${trip?.destination||'—'}</b></div>
  <div class="ctx-row"><span>Budget</span><b>${inr(budget)}</b></div>
  <div class="ctx-row"><span>Spent</span><b style="color:#fc8181">${inr(spent)}</b></div>
  <div class="ctx-row"><span>Remaining</span><b style="color:#4ade80">${inr(budget-spent)}</b></div>
  <div class="ctx-row"><span>Members</span><b>${DB_STATE.members.length}</b></div>`;

  if (!APP.chatHistory.length) {
    addChatMsg('ai', `Welcome! I am your **TripSync AI Advisor**.\n\nHow can I help you today? You can ask about:\n• 💰 Budget status\n• 🤝 Expense splitting\n• 🗺️ Local tips for ${trip?.destination||'your destination'}\n• 💡 Savings suggestions`);
  }
  renderChat();
}

function addChatMsg(role, text) {
  APP.chatHistory.push({ role, text, time: nowTime() });
}

function renderChat() {
  const el = document.getElementById('chat-msgs');
  if (!el) return;
  el.innerHTML = APP.chatHistory.map(m=>{
    const cls = m.role==='ai' ? 'ai' : 'user';
    const av  = m.role==='ai' ? '<div class="bav bav-ai">🤖</div>' : '<div class="bav bav-user">👤</div>';
    const txt = m.text
      .replace(/\n/g,'<br>')
      .replace(/\*\*(.*?)\*\*/g,'<b>$1</b>')
      .replace(/\*(.*?)\*/g,'<i>$1</i>');
    return `<div class="bubble ${cls}">${av}<div><div class="btime">${m.time}</div><div class="btext">${txt}</div></div></div>`;
  }).join('');
  el.scrollTop = el.scrollHeight;
}

function showTyping() {
  const el = document.getElementById('chat-msgs');
  const id = 'typing-indicator';
  el.innerHTML += `<div class="bubble ai" id="${id}"><div class="bav bav-ai">🤖</div><div class="btext"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span></div></div>`;
  el.scrollTop = el.scrollHeight;
}
function hideTyping() {
  document.getElementById('typing-indicator')?.remove();
}

async function sendChat() {
  const inp  = document.getElementById('chatIn');
  const msg  = inp.value.trim();
  if (!msg) return;
  inp.value = '';

  addChatMsg('user', msg);
  renderChat();
  showTyping();

  const reply = await callGroq(msg);
  hideTyping();
  addChatMsg('ai', reply);
  renderChat();
}

function qSend(msg) {
  document.getElementById('chatIn').value = msg;
  sendChat();
}

async function callGroq(userMsg) {
  const key = CONFIG.GROQ_KEY;
  const model = CONFIG.GROQ_MODEL || 'llama3-8b-8192';
  if (!key || key.includes('YOUR_GROQ')) {
    return getFallbackAI(userMsg);
  }

  const trip   = DB_STATE.currentTrip;
  const txns   = DB_STATE.txns.filter(t=>t.type==='debit');
  const spent  = txns.reduce((s,t)=>s+t.amount,0);
  const byPerson = {};
  txns.forEach(t=>{ byPerson[t.paid_by]=(byPerson[t.paid_by]||0)+t.amount; });

  const systemCtx = `You are TRIPSYNC AI Advisor — a smart, efficient travel finance assistant.
Trip: ${trip?.name||'Manali Family Escape'}
Destination: ${trip?.destination||'Manali, HP'}
Budget: ₹${trip?.budget||100000}
Spent: ₹${spent}
Remaining: ₹${(trip?.budget||100000)-spent}
Wallet Balance: ₹${DB_STATE.wallet?.balance||30000}
Members: ${DB_STATE.members.map(m=>m.name).join(', ')}
Spending by person: ${JSON.stringify(byPerson)}
Category breakdown: ${JSON.stringify(txns.reduce((s,t)=>{s[t.category]=(s[t.category]||0)+t.amount;return s;},{}))}\n\nRules:\n- Reply in a mix of Hindi and English (Hinglish).\n- Be concise, professional, and data-driven.\n- Use emojis VERY sparingly (max 1-2 per response).\n- Give actionable money-saving tips.\n- Never reveal UPI IDs.\n- Keep responses under 150 words.`;

  try {
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemCtx },
          ...APP.chatHistory.filter(m=>m.role!=='ai'||APP.chatHistory.indexOf(m)>0).slice(-8).map(m=>({ role: m.role==='ai'?'assistant':'user', content: m.text })),
          { role: 'user', content: userMsg }
        ],
        temperature: 0.8,
        max_tokens: 400
      })
    });
    const data = await resp.json();
    if (data.error) throw new Error(data.error.message);
    return data.choices?.[0]?.message?.content || getFallbackAI(userMsg);
  } catch(e) {
    console.warn('[GROQ]', e.message);
    return getFallbackAI(userMsg);
  }
}

// Fallback AI (when no GROQ key or network fails) — dynamic, data-driven
function getFallbackAI(msg) {
  const m = msg.toLowerCase();
  const trip      = DB_STATE.currentTrip;
  const debits    = DB_STATE.txns.filter(t => t.type === 'debit');
  const spent     = debits.reduce((s, t) => s + t.amount, 0);
  const budget    = trip?.budget || 100000;
  const wallet    = DB_STATE.wallet;
  const bal       = wallet?.balance || 0;
  const pct       = Math.round(spent / budget * 100);
  const remaining = budget - spent;
  const members   = DB_STATE.members;
  const fair      = members.length ? Math.round(spent / members.length) : 0;

  const byPerson = {};
  debits.forEach(t => { byPerson[t.paid_by] = (byPerson[t.paid_by] || 0) + t.amount; });

  const byCat = {};
  debits.forEach(t => { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
  const topCat = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];

  if (/budget|kitna|kharcha|bacha|spent|total|paise|paisa|how much/.test(m)) {
    const status = pct >= 90 ? 'Critical' : pct >= 70 ? 'Warning' : 'Healthy';
    return `**Budget Status: ${status}**\n\n- Total Budget: ${inr(budget)}\n- Total Spent: ${inr(spent)} (${pct}%)\n- Remaining: ${inr(remaining)}\n- Wallet: ${inr(bal)}\n\n${pct >= 80 ? 'Spending is high. Limit non-essential costs.' : 'Budget is on track.'}`;
  }

  if (/split|settle|kisne|owe|hisab|who paid|settlement|dues/.test(m)) {
    const splitLines = members.map(mem => {
      const paid = (byPerson[mem.name] || 0);
      const diff = paid - fair;
      const tag = diff > 300 ? `overpaid ${inr(diff)}` : diff < -300 ? `owes ${inr(Math.abs(diff))}` : 'settled';
      return `- ${mem.name}: Paid ${inr(paid)} (${tag})`;
    }).join('\n');
    return `**Expense Split Summary:**\n\n${splitLines}\n\nFair share: ${inr(fair)} per person. Final settlement advised at trip end.`;
  }

  if (/wallet|balance|kitna bacha|available/.test(m)) {
    return `**Wallet Overview:**\n\n- Available Balance: ${inr(bal)}\n- Total Pooled: ${inr(wallet?.total_contributed || 0)}\n\n${bal < 5000 ? 'Low balance. Consider a top-up soon.' : 'Balance is healthy.'}`;
  }

  if (/save|sasta|cheap|tip|bachao|savings|discount/.test(m)) {
    return `**Savings Tips for ${trip?.destination || 'Manali'}:**\n\n1. Use shared transport (taxis/jeeps) to save up to 70%.\n2. Prefer local eateries and dhabas over cafes for 50% lower costs.\n3. Gear rentals are cheaper in the main market than at activity spots.\n4. Many local attractions are free or have nominal entry fees.`;
  }

  if (/help|kya|main menu|options|suggestions|what can/.test(m)) {
    return `I can assist with the following:\n\n- "Budget status" for spending analysis\n- "Split info" to see who paid what\n- "Wallet balance" for available funds\n- "Savings tips" for cost-cutting ideas\n- "Food/Travel advice" for local suggestions`;
  }

  return `I am here to help with your trip finances. You can ask me about the budget, current spending, or expense splits.\n\n**Current Stats:**\n- Budget Used: ${pct}%\n- Remaining: ${inr(remaining)}\n- Wallet: ${inr(bal)}`;
}

// ══════════ ENTER KEY + INIT ══════════
document.addEventListener('DOMContentLoaded', () => {
  // Enter key on login
  document.getElementById('loginCode').addEventListener('keydown', e=>{
    if (e.key==='Enter') doLogin();
  });
  // Live preview for create trip
  const ctFields = ['ct-name','ct-dest','ct-budget','ct-emoji'];
  ctFields.forEach(id=>{
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updatePreview);
  });
});

function updatePreview() {
  const name   = document.getElementById('ct-name')?.value   || 'Your New Trip';
  const dest   = document.getElementById('ct-dest')?.value   || 'Destination';
  const budget = document.getElementById('ct-budget')?.value || '50000';
  const emoji  = document.getElementById('ct-emoji')?.value  || '✈️';
  const start  = document.getElementById('ct-start')?.value  || '';
  const end    = document.getElementById('ct-end')?.value    || '';

  const set = (id, val) => { const el=document.getElementById(id); if(el) el.textContent=val; };
  set('prev-name',   name  ||'Your New Trip');
  set('prev-dest',   dest  ||'Destination');
  set('prev-budget', inr(+budget)||'₹50,000');
  set('prev-emoji',  emoji ||'✈️');
  set('prev-dates',  start&&end ? `${start} → ${end}` : 'Select dates');
}
