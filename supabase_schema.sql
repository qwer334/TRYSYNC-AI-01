-- ══════════════════════════════════════════════════════════════
--  PAYTM AI TRIP — Supabase SQL Schema
--  Paste this ENTIRE file into Supabase SQL Editor → Run
-- ══════════════════════════════════════════════════════════════

-- 1. USERS TABLE (hardcoded 4 members, seeded below)
CREATE TABLE IF NOT EXISTS users (
    id          TEXT PRIMARY KEY,          -- 'rahul','priya','arjun','ananya'
    name        TEXT NOT NULL,
    phone       TEXT,
    role        TEXT DEFAULT 'member',     -- 'admin' or 'member'
    color       TEXT DEFAULT '#002970',
    initials    TEXT,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 2. TRIPS TABLE
CREATE TABLE IF NOT EXISTS trips (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name         TEXT NOT NULL,
    destination  TEXT NOT NULL,
    start_date   DATE NOT NULL,
    end_date     DATE NOT NULL,
    budget       NUMERIC(12,2) DEFAULT 0,
    spent        NUMERIC(12,2) DEFAULT 0,
    status       TEXT DEFAULT 'planned'
                 CHECK (status IN ('planned','active','completed')),
    emoji        TEXT DEFAULT '✈️',
    created_by   TEXT REFERENCES users(id),
    created_at   TIMESTAMPTZ DEFAULT NOW(),
    ended_at     TIMESTAMPTZ
);

-- 3. TRIP MEMBERS (who is in which trip)
CREATE TABLE IF NOT EXISTS trip_members (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id      UUID REFERENCES trips(id) ON DELETE CASCADE,
    user_id      TEXT REFERENCES users(id),
    joined_at    TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(trip_id, user_id)
);

-- 4. SHARED WALLETS
CREATE TABLE IF NOT EXISTS wallets (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id           UUID UNIQUE REFERENCES trips(id) ON DELETE CASCADE,
    balance           NUMERIC(12,2) DEFAULT 0,
    total_contributed NUMERIC(12,2) DEFAULT 0,
    withdraw_limit    NUMERIC(12,2) DEFAULT 5000,
    created_at        TIMESTAMPTZ DEFAULT NOW()
);

-- 5. WALLET CONTRIBUTIONS
CREATE TABLE IF NOT EXISTS contributions (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_id  UUID REFERENCES wallets(id) ON DELETE CASCADE,
    user_id    TEXT REFERENCES users(id),
    amount     NUMERIC(12,2) NOT NULL,
    added_at   TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TRANSACTIONS
CREATE TABLE IF NOT EXISTS transactions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id     UUID REFERENCES trips(id) ON DELETE SET NULL,
    user_id     TEXT REFERENCES users(id),
    description TEXT NOT NULL,
    category    TEXT DEFAULT 'Misc',
    amount      NUMERIC(12,2) NOT NULL,
    type        TEXT DEFAULT 'debit' CHECK (type IN ('debit','credit')),
    is_trip_exp BOOLEAN DEFAULT TRUE,
    upi_ref     TEXT,                      -- masked UPI ref only, never full ID
    paid_by     TEXT,
    emoji       TEXT DEFAULT '💳',
    note        TEXT,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 7. CONSENT REQUESTS (for large withdrawals)
CREATE TABLE IF NOT EXISTS consent_requests (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id      UUID REFERENCES trips(id) ON DELETE CASCADE,
    wallet_id    UUID REFERENCES wallets(id) ON DELETE CASCADE,
    requested_by TEXT REFERENCES users(id),
    amount       NUMERIC(12,2) NOT NULL,
    reason       TEXT,
    status       TEXT DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    approvals    INT DEFAULT 0,
    created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ══════════════════════════════════════════════════════════════
--  ROW LEVEL SECURITY
-- ══════════════════════════════════════════════════════════════
ALTER TABLE users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE trips             ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_members      ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallets           ENABLE ROW LEVEL SECURITY;
ALTER TABLE contributions     ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_requests  ENABLE ROW LEVEL SECURITY;

-- Public anon access (hackathon prototype — auth handled in app)
CREATE POLICY "anon_all_users"            ON users            FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "anon_all_trips"            ON trips            FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "anon_all_trip_members"     ON trip_members     FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "anon_all_wallets"          ON wallets          FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "anon_all_contributions"    ON contributions    FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "anon_all_transactions"     ON transactions     FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "anon_all_consent"          ON consent_requests FOR ALL USING (true) WITH CHECK (true);

-- ══════════════════════════════════════════════════════════════
--  SEED DATA — 4 hardcoded users
-- ══════════════════════════════════════════════════════════════
INSERT INTO users (id, name, phone, role, color, initials) VALUES
  ('rahul',  'Rahul Sharma',  '+91 98765 43210', 'admin',  '#002970', 'RS'),
  ('priya',  'Priya Sharma',  '+91 98765 43211', 'member', '#0077b6', 'PS'),
  ('arjun',  'Arjun Mehta',   '+91 98765 43212', 'member', '#00b4d8', 'AM'),
  ('ananya', 'Ananya Singh',  '+91 98765 43213', 'member', '#f39c12', 'AS')
ON CONFLICT (id) DO NOTHING;

-- ══════════════════════════════════════════════════════════════
--  SEED DEMO TRIP (Manali)
-- ══════════════════════════════════════════════════════════════
DO $$
DECLARE
  trip_id  UUID;
  wallet_id UUID;
BEGIN
  INSERT INTO trips (id, name, destination, start_date, end_date, budget, spent, status, emoji, created_by)
  VALUES (
    'a1b2c3d4-0000-0000-0000-000000000001',
    'Manali Family Escape', 'Manali, Himachal Pradesh',
    '2025-05-15', '2025-05-25', 85000, 52340, 'active', '🏔️', 'rahul'
  ) ON CONFLICT DO NOTHING
  RETURNING id INTO trip_id;

  IF trip_id IS NOT NULL THEN
    -- Add all members
    INSERT INTO trip_members (trip_id, user_id) VALUES
      (trip_id,'rahul'),(trip_id,'priya'),(trip_id,'arjun'),(trip_id,'ananya')
    ON CONFLICT DO NOTHING;

    -- Create wallet
    INSERT INTO wallets (trip_id, balance, total_contributed, withdraw_limit)
    VALUES (trip_id, 17660, 70000, 5000)
    ON CONFLICT DO NOTHING
    RETURNING id INTO wallet_id;

    -- Contributions
    IF wallet_id IS NOT NULL THEN
      INSERT INTO contributions (wallet_id, user_id, amount) VALUES
        (wallet_id,'rahul',25000),(wallet_id,'priya',20000),
        (wallet_id,'arjun',15000),(wallet_id,'ananya',10000)
      ON CONFLICT DO NOTHING;
    END IF;

    -- Sample transactions
    INSERT INTO transactions (trip_id, user_id, description, category, amount, type, is_trip_exp, paid_by, emoji) VALUES
      (trip_id,'rahul', 'Hotel Snowflake — 3 nights',     'Hotel',     18000,'debit',true,'Rahul Sharma','🏨'),
      (trip_id,'priya', 'Delhi → Manali Volvo Bus ×4',    'Travel',     7200,'debit',true,'Priya Sharma','🚌'),
      (trip_id,'arjun', 'Solang Valley Activity Pass',    'Adventure',  4800,'debit',true,'Arjun Mehta', '🎿'),
      (trip_id,'rahul', 'Johnson''s Café — Dinner',       'Food',       2200,'debit',true,'Rahul Sharma','🍽️'),
      (trip_id,'priya', 'Local Taxi — Rohtang Pass',      'Travel',     3500,'debit',true,'Priya Sharma','🚖'),
      (trip_id,'ananya','Himalayan Craft Store',          'Shopping',   5600,'debit',true,'Ananya Singh','🛍️'),
      (trip_id,'rahul', 'Café 1947 — Breakfast ×4',       'Food',       1840,'debit',true,'Rahul Sharma','☕'),
      (trip_id,'arjun', 'Photography Permit',             'Activities',  600,'debit',true,'Arjun Mehta', '📸'),
      (trip_id,'priya', 'Medical — Altitude medicine',    'Medical',    1200,'debit',true,'Priya Sharma','💊'),
      (trip_id,'arjun', 'Paragliding — 2 persons',        'Adventure',  3800,'debit',true,'Arjun Mehta', '🪂'),
      (trip_id,'ananya','Woolens & Jacket Shopping',      'Shopping',   3600,'debit',true,'Ananya Singh','🧣')
    ON CONFLICT DO NOTHING;
  END IF;
END $$;
