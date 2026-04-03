# ✈️ Paytm AI Trip — Complete Setup Guide

## 📁 Files in this ZIP

```
paytm-ai-trip/
├── index.html           ← Main app (all pages)
├── style.css            ← Paytm design system
├── config.js            ← ⚙️ YOUR KEYS GO HERE (only file to edit)
├── db.js                ← Supabase database layer
├── app.js               ← App logic, QR scanner, AI chat
├── supabase_schema.sql  ← Paste this into Supabase SQL Editor
└── README.md            ← This file
```

---

## 🔐 Secret Login Codes (CONFIDENTIAL — share privately)

| Member          | Select Account       | Secret Code   |
|-----------------|----------------------|---------------|
| Rahul Sharma    | Admin Account        | `RAHUL2025`   |
| Priya Sharma    | Member               | `PRIYA2025`   |
| Arjun Mehta     | Member               | `ARJUN2025`   |
| Ananya Singh    | Member               | `ANANYA2025`  |

⚠️ Do NOT push `config.js` to public GitHub — it has secret codes!

---

## 🚀 Step 1 — Run the App (No Setup Needed!)

**Option A — Double click (Instant)**
Just open `index.html` in Chrome/Edge. Done! Runs on demo data.

**Option B — VS Code Live Server (Best for demo)**
1. Install VS Code extension: **Live Server** (by Ritwick Dey)
2. Right-click `index.html` → **Open with Live Server**
3. Opens at `http://127.0.0.1:5500`

**Option C — Python**
```bash
cd paytm-ai-trip
python -m http.server 3000
# Open http://localhost:3000
```

> The app works FULLY without any setup — Supabase and Gemini are optional upgrades.

---

## 🗄️ Step 2 — Supabase Setup (Real Database)

### A. Create Account
1. Go to **https://supabase.com** → Sign up free
2. Click **New Project**
3. Name: `paytm-ai-trip` | Region: **Southeast Asia (Singapore)** | Set a password
4. Wait ~2 minutes for project to initialize

### B. Run SQL Schema
1. Left sidebar → **SQL Editor** → **New Query**
2. Open `supabase_schema.sql` from this ZIP
3. Copy the ENTIRE content → Paste into SQL Editor → Click **RUN** (►)
4. You should see: `Success. No rows returned` ✅

### C. Get Your Keys
1. Left sidebar → **Project Settings** (⚙️) → **API**
2. Copy these two values:
   - **Project URL** → looks like `https://abcxyz123.supabase.co`
   - **anon public** key → long string starting with `eyJh...`

### D. Add Keys to App
Open `config.js` and replace:
```js
SUPABASE_URL:  'https://YOUR_PROJECT.supabase.co',  // ← paste Project URL
SUPABASE_ANON: 'YOUR_ANON_KEY_HERE',                // ← paste anon key
```

---

## 🤖 Step 3 — Gemini AI Setup (Smart Chatbot)

1. Go to **https://aistudio.google.com**
2. Click **Get API Key** (top right) → **Create API Key** → Free!
3. Copy the key (starts with `AIza...`)
4. Open `config.js` → replace:
```js
GEMINI_KEY: 'YOUR_GEMINI_API_KEY_HERE',  // ← paste Gemini key
```

> Without Gemini key, the AI advisor uses a smart offline fallback — still works great for demos!

---

## 📷 Step 4 — QR Scanner (Camera)

**Requires HTTPS or localhost** — camera won't work on `file://`

✅ Works on: `http://localhost` / `http://127.0.0.1` / any HTTPS URL
❌ Does NOT work: double-click `index.html` (use Live Server instead)

**Testing QR without a real UPI QR:**
The app auto-detects UPI QRs. For demo, you can:
1. Show any UPI QR (PhonePe, Google Pay, Paytm merchant QR)
2. It will extract and MASK the UPI ID (safe — raw ID never stored)
3. Name is looked up from the demo map in `config.js`
4. Add more UPI → Name mappings in `config.js` under `UPI_DEMO_MAP`

---

## ✅ Final Checklist

| Task | Status |
|------|--------|
| Open `index.html` in browser | Required |
| Use Live Server (not file://) | Required for QR camera |
| Add Supabase URL + Key in `config.js` | Optional (real DB) |
| Run `supabase_schema.sql` in Supabase | Optional (real DB) |
| Add Gemini API Key in `config.js` | Optional (smart AI) |

---

## 🔒 Security Notes

- **UPI IDs are never stored** — only masked version (e.g. `r*****@paytm`) is saved
- **Secret codes** are in `config.js` only — never sent to server
- **No real payment** happens — this is a prototype tracker only
- Supabase RLS enabled — data protected at database level

---

## 🛠️ Common Issues

| Problem | Fix |
|---------|-----|
| Camera not working | Use Live Server, not file:// |
| Supabase not connecting | Check URL has `https://`, key is anon not service_role |
| Gemini not responding | Check API key at aistudio.google.com, enable billing if needed |
| QR not scanning | Good lighting, hold steady, try Google Pay merchant QR |
| Login not working | Codes are case-sensitive: `RAHUL2025` not `rahul2025` |

---

Built with ❤️ for Paytm Hackathon 2025
Stack: HTML + CSS + Vanilla JS + Supabase + Gemini 1.5 Flash
