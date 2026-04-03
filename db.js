/* ══════════════════════════════════════════════
   DB.JS — Supabase layer + offline mock fallback
   All DB calls go through this file only.
══════════════════════════════════════════════ */

const DB_STATE = {
  sb: null,           // supabase client
  online: false,      // connected to supabase?
  currentTrip: null,  // active trip object
  wallet: null,       // active wallet object
  trips: [],
  members: [],        // all 4 users
  txns: [],
  contributions: [],
  consentReqs: [],
};

// ══════════ MOCK DATA (offline fallback) ══════════
const MOCK = {
  TRIP_ID: 'a1b2c3d4-0000-0000-0000-000000000001',

  trips: [
    { id:'a1b2c3d4-0000-0000-0000-000000000001', name:'Manali Family Escape', destination:'Manali, Himachal Pradesh', start_date:'2025-05-15', end_date:'2025-05-25', budget:100000, spent:70000, status:'active', emoji:'🏔️', created_by:'rahul' },
    { id:'b2c3d4e5-0000-0000-0000-000000000002', name:'Goa Weekend Getaway', destination:'Goa', start_date:'2025-06-01', end_date:'2025-06-04', budget:40000, spent:0, status:'planned', emoji:'🏖️', created_by:'rahul' },
    { id:'c3d4e5f6-0000-0000-0000-000000000003', name:'Rajasthan Heritage Tour', destination:'Jaipur → Udaipur', start_date:'2025-03-01', end_date:'2025-03-10', budget:80000, spent:78000, status:'completed', emoji:'🏰', created_by:'rahul' },
  ],

  // 4 members, unequal contributions = ₹1,00,000 total pool
  members: [
    { id:'rahul',  name:'Rahul Sharma', phone:'+91 98765 43210', role:'admin',  color:'#00b9f5', initials:'RS' },
    { id:'priya',  name:'Priya Sharma', phone:'+91 98765 43211', role:'member', color:'#f43f5e', initials:'PS' },
    { id:'arjun',  name:'Arjun Mehta',  phone:'+91 98765 43212', role:'member', color:'#22c55e', initials:'AM' },
    { id:'ananya', name:'Ananya Singh', phone:'+91 98765 43213', role:'member', color:'#ec4899', initials:'AS' },
  ],

  // ₹1,00,000 total contributed | ₹70,000 spent | ₹30,000 balance
  wallet: { id:'w1', trip_id:'a1b2c3d4-0000-0000-0000-000000000001', balance:30000, total_contributed:100000, withdraw_limit:5000 },

  // Unequal contributions — 35k+25k+22k+18k = 1,00,000 ✓
  contributions: [
    { id:'c1', wallet_id:'w1', user_id:'rahul',  amount:35000, added_at:'2025-05-14' },
    { id:'c2', wallet_id:'w1', user_id:'priya',  amount:25000, added_at:'2025-05-14' },
    { id:'c3', wallet_id:'w1', user_id:'arjun',  amount:22000, added_at:'2025-05-14' },
    { id:'c4', wallet_id:'w1', user_id:'ananya', amount:18000, added_at:'2025-05-14' },
  ],

  // 6 transactions totaling exactly ₹70,000
  // Hotel 18k + Bus 7k + Adventure 9k + Food 11k + Shopping 15k + Travel 10k = 70,000
  txns: [
    { id:'t1', trip_id:'a1b2c3d4-0000-0000-0000-000000000001', user_id:'rahul',  description:'Hotel Snowflake — 3 nights',      category:'Hotel',     amount:18000, type:'debit',  is_trip_exp:true, paid_by:'Rahul Sharma', emoji:'🏨', upi_ref:null, created_at:'2025-05-15T14:30:00Z' },
    { id:'t2', trip_id:'a1b2c3d4-0000-0000-0000-000000000001', user_id:'priya',  description:'Delhi → Manali Volvo Bus ×4',     category:'Travel',    amount:7000,  type:'debit',  is_trip_exp:true, paid_by:'Priya Sharma', emoji:'🚌', upi_ref:null, created_at:'2025-05-15T08:00:00Z' },
    { id:'t3', trip_id:'a1b2c3d4-0000-0000-0000-000000000001', user_id:'arjun',  description:'Solang Valley + Paragliding',     category:'Adventure', amount:9000,  type:'debit',  is_trip_exp:true, paid_by:'Arjun Mehta',  emoji:'🏵️', upi_ref:null, created_at:'2025-05-16T11:00:00Z' },
    { id:'t4', trip_id:'a1b2c3d4-0000-0000-0000-000000000001', user_id:'rahul',  description:'Group Meals — 5 days',             category:'Food',      amount:11000, type:'debit',  is_trip_exp:true, paid_by:'Rahul Sharma', emoji:'🍽️', upi_ref:null, created_at:'2025-05-16T20:30:00Z' },
    { id:'t5', trip_id:'a1b2c3d4-0000-0000-0000-000000000001', user_id:'ananya', description:'Himalayan Craft + Woolens',        category:'Shopping',  amount:15000, type:'debit',  is_trip_exp:true, paid_by:'Ananya Singh', emoji:'🛒', upi_ref:null, created_at:'2025-05-17T15:00:00Z' },
    { id:'t6', trip_id:'a1b2c3d4-0000-0000-0000-000000000001', user_id:'priya',  description:'Local Taxi — Rohtang + Sissu',    category:'Travel',    amount:10000, type:'debit',  is_trip_exp:true, paid_by:'Priya Sharma', emoji:'🚖', upi_ref:null, created_at:'2025-05-17T07:00:00Z' },
  ],

  bills: [
    { name:'Netflix Subscription',    date:'Jun 1',  amt:649,   icon:'📺' },
    { name:'Jio Postpaid — Rahul',    date:'Jun 2',  amt:399,   icon:'📱' },
    { name:'Electricity Bill',        date:'Jun 5',  amt:2140,  icon:'⚡' },
    { name:'Amazon Prime',            date:'Jun 7',  amt:179,   icon:'📦' },
    { name:'Swiggy One',              date:'Jun 9',  amt:149,   icon:'🍔' },
    { name:'LIC Premium',             date:'Jun 10', amt:5800,  icon:'🛡️' },
    { name:'DTH Recharge',            date:'Jun 11', amt:399,   icon:'📡' },
    { name:'HDFC Credit Card Bill',   date:'Jun 15', amt:12400, icon:'💳' },
    { name:'SIP — Mirae Asset Fund',  date:'Jun 16', amt:5000,  icon:'📈' },
    { name:'Gas Cylinder',            date:'Jun 18', amt:920,   icon:'🔥' },
  ],

  catColors: {
    Hotel:'#002970', Travel:'#0077b6', Food:'#f39c12', Adventure:'#22c55e',
    Shopping:'#ec4899', Medical:'#ef4444', Activities:'#8b5cf6',
    Wallet:'#64748b', Misc:'#94a3b8',
  },
};

// ══════════ INIT SUPABASE ══════════
async function initDB() {
  const url = CONFIG.SUPABASE_URL;
  const key = CONFIG.SUPABASE_ANON;

  if (!url || url.includes('YOUR_PROJECT') || !key || key.includes('YOUR_ANON')) {
    console.warn('[DB] No Supabase config — using mock data');
    loadMockData();
    return false;
  }

  try {
    DB_STATE.sb = supabase.createClient(url, key);
    // Quick ping
    const { error } = await DB_STATE.sb.from('users').select('id').limit(1);
    if (error) throw error;
    DB_STATE.online = true;
    console.log('[DB] Supabase connected ✓');
    await syncMockToSupabase();
    await loadFromSupabase();
    return true;
  } catch(e) {
    console.warn('[DB] Supabase failed, using mock:', e.message);
    loadMockData();
    return false;
  }
}

function loadMockData() {
  DB_STATE.trips         = [...MOCK.trips];
  DB_STATE.members       = [...MOCK.members];
  DB_STATE.wallet        = { ...MOCK.wallet };
  DB_STATE.contributions = [...MOCK.contributions];
  DB_STATE.txns          = [...MOCK.txns];
  DB_STATE.consentReqs   = [];
  DB_STATE.currentTrip   = DB_STATE.trips.find(t=>t.status==='active') || DB_STATE.trips[0];
}

async function syncMockToSupabase() {
  if (!DB_STATE.online) return;
  const sb = DB_STATE.sb;

  // Check if users exist
  const { data: existingUsers } = await sb.from('users').select('id');
  if (!existingUsers || existingUsers.length === 0) {
    console.log('[DB] Migrating MOCK members to Supabase...');
    await sb.from('users').insert(MOCK.members);
  }

  // Check if trips exist
  const { data: existingTrips } = await sb.from('trips').select('id');
  if (!existingTrips || existingTrips.length === 0) {
    console.log('[DB] Migrating MOCK trips to Supabase...');
    // We need to strip IDs if they are UUIDs and not present in mock, but here mock has IDs
    await sb.from('trips').insert(MOCK.trips);
    
    // Insert wallet for the first trip
    const tripId = MOCK.trips[0].id;
    await sb.from('wallets').insert({ ...MOCK.wallet, trip_id: tripId, id: undefined });
    
    // Insert contributions
    await sb.from('contributions').insert(MOCK.contributions.map(c => ({ ...c, id: undefined })));
    
    // Insert transactions
    await sb.from('transactions').insert(MOCK.txns.map(t => ({ ...t, id: undefined })));
  }
}

async function loadFromSupabase() {
  const sb = DB_STATE.sb;
  const [{ data: trips }, { data: users }, { data: txns }] = await Promise.all([
    sb.from('trips').select('*').order('created_at', { ascending: false }),
    sb.from('users').select('*'),
    sb.from('transactions').select('*').order('created_at', { ascending: false }),
  ]);

  DB_STATE.trips   = trips   || MOCK.trips;
  DB_STATE.members = users   || MOCK.members;
  DB_STATE.txns    = txns    || MOCK.txns;
  DB_STATE.currentTrip = DB_STATE.trips.find(t=>t.status==='active') || DB_STATE.trips[0];

  if (DB_STATE.currentTrip) {
    const [{ data: wallet }, { data: contribs }, { data: consents }] = await Promise.all([
      sb.from('wallets').select('*').eq('trip_id', DB_STATE.currentTrip.id).single(),
      sb.from('contributions').select('*').eq('wallet_id', DB_STATE.currentTrip.id),
      sb.from('consent_requests').select('*').eq('trip_id', DB_STATE.currentTrip.id).eq('status','pending'),
    ]);
    DB_STATE.wallet       = wallet    || MOCK.wallet;
    DB_STATE.contributions= contribs  || MOCK.contributions;
    DB_STATE.consentReqs  = consents  || [];
  }
}

// ══════════ WRITE HELPERS ══════════
async function dbInsert(table, data) {
  if (DB_STATE.online) {
    const { error } = await DB_STATE.sb.from(table).insert(data);
    if (error) console.error('[DB insert]', table, error.message);
  }
  // Always update local state too (optimistic)
}

async function dbUpdate(table, data, match) {
  if (DB_STATE.online) {
    let q = DB_STATE.sb.from(table).update(data);
    Object.entries(match).forEach(([k,v]) => q = q.eq(k, v));
    const { error } = await q;
    if (error) console.error('[DB update]', table, error.message);
  }
}

// ══════════ TRIP OPERATIONS ══════════
async function dbCreateTrip(tripData, memberIds) {
  const trip = {
    name:        tripData.name,
    destination: tripData.destination,
    start_date:  tripData.startDate,
    end_date:    tripData.endDate,
    budget:      tripData.budget,
    spent:       0,
    status:      'planned',
    emoji:       tripData.emoji,
    created_by:  APP.user.id,
  };

  if (DB_STATE.online) {
    const { data, error } = await DB_STATE.sb.from('trips').insert(trip).select().single();
    if (error) throw error;
    trip.id = data.id;

    // Insert members
    const memberRows = memberIds.map(uid => ({ trip_id: trip.id, user_id: uid }));
    await DB_STATE.sb.from('trip_members').insert(memberRows);

    // Create wallet
    const { data: wData } = await DB_STATE.sb.from('wallets').insert({
      trip_id: trip.id, balance: 0, total_contributed: 0,
      withdraw_limit: tripData.limit
    }).select().single();
    trip.wallet_id = wData?.id;
  } else {
    trip.id = 'local-' + Date.now();
  }

  DB_STATE.trips.unshift(trip);
  return trip;
}

async function dbEndTrip(tripId) {
  const now = new Date().toISOString();
  await dbUpdate('trips', { status: 'completed', ended_at: now }, { id: tripId });
  const t = DB_STATE.trips.find(x => x.id === tripId);
  if (t) t.status = 'completed';
}

async function dbAddFunds(amount, userId) {
  const w = DB_STATE.wallet;
  if (!w) return;
  w.balance += amount;
  w.total_contributed += amount;

  // Update contribution for this user
  const contrib = DB_STATE.contributions.find(c => c.user_id === userId);
  if (contrib) contrib.amount += amount;
  else DB_STATE.contributions.push({ id:'c'+Date.now(), wallet_id:w.id, user_id:userId, amount, added_at:new Date().toISOString() });

  // Add credit transaction
  const txn = {
    trip_id: DB_STATE.currentTrip?.id, user_id: userId,
    description: `Wallet Top-up by ${APP.user.name}`,
    category:'Wallet', amount, type:'credit', is_trip_exp:false,
    paid_by: APP.user.name, emoji:'💰', upi_ref:null,
    created_at: new Date().toISOString(),
    id: 'local-' + Date.now(),
  };
  DB_STATE.txns.unshift(txn);

  if (DB_STATE.online && w.id && !w.id.startsWith('local')) {
    await dbUpdate('wallets', { balance: w.balance, total_contributed: w.total_contributed }, { id: w.id });
    await dbInsert('contributions', { wallet_id: w.id, user_id: userId, amount });
    await dbInsert('transactions', { ...txn, id: undefined });
  }
}

async function dbWithdraw(amount, reason, userId) {
  const w = DB_STATE.wallet;
  if (!w || amount > w.balance) return false;
  w.balance -= amount;

  const txn = {
    id: 'local-'+Date.now(), trip_id: DB_STATE.currentTrip?.id, user_id: userId,
    description: reason||'Withdrawal', category:'Misc', amount, type:'debit',
    is_trip_exp:true, paid_by:APP.user.name, emoji:'💸', upi_ref:null,
    created_at: new Date().toISOString(),
  };
  DB_STATE.txns.unshift(txn);

  if (DB_STATE.online && w.id && !w.id.startsWith('local')) {
    await dbUpdate('wallets', { balance: w.balance }, { id: w.id });
    await dbInsert('transactions', { ...txn, id: undefined });
  }
  return true;
}

async function dbAddConsent(amount, reason, userId) {
  const req = {
    id: 'cr'+Date.now(), trip_id: DB_STATE.currentTrip?.id,
    wallet_id: DB_STATE.wallet?.id, requested_by: userId,
    amount, reason, status:'pending', approvals:0,
    created_at: new Date().toISOString(),
  };
  DB_STATE.consentReqs.push(req);
  if (DB_STATE.online) await dbInsert('consent_requests', { ...req, id: undefined });
  return req;
}

async function dbApproveConsent(reqId) {
  const r = DB_STATE.consentReqs.find(x => x.id === reqId);
  if (!r) return;
  r.approvals++;
  r.status = 'approved';
  const success = await dbWithdraw(r.amount, r.reason, r.requested_by);
  if (DB_STATE.online) await dbUpdate('consent_requests', { status:'approved', approvals:r.approvals }, { id: reqId });
  return success;
}

async function dbRejectConsent(reqId) {
  const r = DB_STATE.consentReqs.find(x => x.id === reqId);
  if (!r) return;
  r.status = 'rejected';
  if (DB_STATE.online) await dbUpdate('consent_requests', { status:'rejected' }, { id: reqId });
}

async function dbAddTxn(txnData) {
  const tripId = DB_STATE.currentTrip?.id;
  const txn = {
    id: 'local-'+Date.now(),
    trip_id: tripId,
    user_id: APP.user.id,
    description: txnData.desc,
    category: txnData.cat,
    amount: txnData.amt,
    type: txnData.type,
    is_trip_exp: txnData.isTrip,
    paid_by: APP.user.name,
    emoji: txnData.emoji || '💳',
    upi_ref: txnData.upiRef || null,   // MASKED only, never full UPI ID
    note: txnData.note || null,
    created_at: new Date().toISOString(),
  };
  DB_STATE.txns.unshift(txn);

  if (txnData.type === 'debit' && DB_STATE.currentTrip) {
    DB_STATE.currentTrip.spent = (DB_STATE.currentTrip.spent || 0) + txnData.amt;
  }

  if (DB_STATE.online && tripId && !tripId.startsWith('local')) {
    const { error } = await DB_STATE.sb.from('transactions').insert({ ...txn, id: undefined });
    if (!error && txnData.type === 'debit') {
      await dbUpdate('trips', { spent: DB_STATE.currentTrip.spent }, { id: tripId });
    }
  }
  return txn;
}
