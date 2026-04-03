// ══════════════════════════════════════════════════════════
//  CONFIG.JS  —  Fill in your keys here, nowhere else!
//  This file is the ONLY place you need to edit.
// ══════════════════════════════════════════════════════════

const CONFIG = {

  // ── Supabase ──────────────────────────────────────────
  // Get from: supabase.com → Your Project → Settings → API
  SUPABASE_URL:  'https://jykncayryydhfhjpabub.supabase.co',
  SUPABASE_ANON: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp5a25jYXlyeXlkaGZoanBhYnViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUwNTExMzEsImV4cCI6MjA5MDYyNzEzMX0.EV9Zk99Kz9-VBh43lGCz25njLD5Mz8PFG1Z8Umg4GO8',

  // ── GROQ AI ───────────────────────────────────────────
  // Get from: console.groq.com → API Keys
  GROQ_KEY:    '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',
  GROQ_MODEL:  'llama3-8b-8192',
  // ── App Settings ──────────────────────────────────────
  WITHDRAW_LIMIT: 5000,   // ₹ above this = consent needed
  APP_NAME:       'TRIPSYNC AI',

  // ── Secret Login Codes ────────────────────────────────
  // DO NOT share this file publicly / push to GitHub!
  CODES: {
    rahul:  'RAHUL2025',
    priya: 'PRIYA2025',
    arjun:  'ARJUN2025',
    ananya: 'ANANYA2025',
  },

  // ── Demo UPI → Name map (no real UPI stored/leaked) ──
  // QR scan extracts UPI ID → shown briefly → only masked
  // version stored. Real name fetched from this safe map.
  UPI_DEMO_MAP: {
    'rahul@paytm':       'Rahul Sharma',
    'priya@paytm':      'Priya Sharma',
    'arjun@paytm':       'Arjun Mehta',
    'ananya@paytm':      'Ananya Singh',
    'hotel@icici':       'Hotel Snowflake',
    'cafe1947@upi':      'Café 1947',
    'solang@sbi':        'Solang Valley Tourism',
    'manalicraft@paytm': 'Himalayan Craft Store',
    // Add more as needed for demo
  },
};
