# QalbSense *(by Fitrah)*

> **Sense your heart. Learn Tazkiyah. Return to Allah.**  
> *Grounded in revelation. Dedicated to healing the heart.*

**QalbSense** is an Islamic personal development, *Muḥāsabah* (self-reflection), and *Tazkiyat an-Nafs* web application rooted in the Qur’an, authentic Sunnah, and 14 centuries of classical Islamic psychology (Imam Ibn Taymiyyah, Imam al-Ghazālī, Ibn al-Qayyim, and Abu Zayd al-Balkhī).

---

## Core Features

### Public Sanctuary & Education
- **Landing Page (`/`):** Introduces QalbSense’s Prophetic *Waqfah → Kashf → Tadabbur & Du‘ā’* rhythm, the Qur’an as *Shifā’* (*Surah Yūnus 10:57*), an interactive app preview, and *Amanah* privacy commitments.
- **Founding Cohort Waitlist (`/waitlist`):** Captures early cohort signups and interest areas in Firestore.
- **Tazkiyah Journal Blog (`/blog`, `/blog/:slug`):** Editorial essays on *Tazkiyat an-Nafs* and heart psychology, backed by a **Firebase Blog CMS** (`/admin/blog`) with drafts, publishing, and mood-tag linking.

### Daily Sanctuary App (`/app`)
- **Firebase Authentication:** Email/password account creation and sign-in, session-aware sign-out, and email-based password reset.
- **2-Step Mood & Intensity Check-In:** Track inner states across 20 nuanced Islamic psychology emotions (*Qabḍ*, *Basṭ*, *Sakīnah*, *Al-Qalaq*, *Nadam*, etc.) calibrated by intensity.
- **Mood-Aware Voice & Text Journaling:** Reflective prompts, auto-saved local drafts, and hands-free voice journaling.
- **Revelation-Anchored AI Reflections (Pop-Out Modal):**
  - Concise, plain-English single-paragraph reflections with all Arabic terms translated in context.
  - **Dynamic Verified Sunnah Matching:** Selects from a curated library of authentic Hadiths (*Sahih al-Bukhari*, *Sahih Muslim*, *Sunan Abi Dawud*, *Jami‘ at-Tirmidhi*, *Sunan Ibn Majah*) matched to both mood and journal content.
  - **Dynamic *Asmā’ullāh al-Ḥusnā*:** Weaves in a fitting Name of Allah when relevant.
  - **Qur’an Verification, Audio & Tafsīr:** Verifies Āyāt via the **Quran Foundation Content API v4** (with curated fallback), Alafasy recitation audio, and *Tafsīr Ibn Kathīr*.
  - **Multi-Provider Resilience & Guardrails:** Groq (`openai/gpt-oss-120b` → `openai/gpt-oss-20b`) with automatic **Gemini (`gemini-3.8-flash`)** backup, plus scope and safety guardrails.
- **Weekly Heart & Learning Mirror (`/weekly-digest` — Semantic Vector RAG):**
  - Combines the last 7 days of mood check-ins, reflections, Sunnah steps practiced, and Tazkiyah Blog essays read.
  - Uses **Gemini vector embeddings (`gemini-embedding-001`)** + cosine similarity (`server/ragService.js`) to recommend the most relevant unread Tazkiyah essay.
- **History & Vision Tabs:** `Home` · `Mood` · `Journal` · `Reflect` · `Digest` · `Coming Soon` (locked preview of upcoming *Qalb* expansions: *Niyyah & Ikhlāṣ*, *Khushū‘ in Ṣalāh*, *Amrāḍ al-Qulūb*, *‘Aql & Istikhārah*, *Tazkiyah Courses*, and *Heart Pharmacy & Ṣuḥbah*).

---

## Tech Stack

- **Frontend:** React 19, Vite 7, React Router 7
- **Backend:** Node.js, Express 5 (`server/index.js`) hosted on Render
- **Auth & Database:** Firebase Authentication & Cloud Firestore (with per-user `firestore.rules`)
- **Edge security:** Cloudflare is not active yet; the current public deployment is GitHub Pages.
- **AI & Islamic APIs:**
  - Groq Chat Completions API (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`)
  - Google Gemini API (`gemini-3.8-flash` backup + `gemini-embedding-001` for Semantic RAG)
  - Quran Foundation Content API v4 (OAuth2 `client_credentials` + Tafsīr & Audio)
- **Deployment:** GitHub Pages (`.github/workflows/deploy-pages.yml`) & Render (`render.yaml`)

---

## Project Structure

```text
qalb_sense_mvp/
├── .github/workflows/deploy-pages.yml   # Automated GitHub Pages build & deploy
├── firestore.rules                      # Per-user Firestore security & CMS admin rules
├── render.yaml                          # Render Blueprint for backend API
├── server/
│   ├── index.js                         # Express API (/api/reflection, /api/weekly-digest, /api/ayah, /api/tafsir, /health)
│   ├── quranService.js                  # Quran Foundation v4 OAuth, verse/Tafsir lookup & curated fallback
│   ├── sunnahService.js                 # Verified Hadith library & dynamic Name of Allah matching
│   ├── ragService.js                    # Blog chunking, Gemini vector embeddings & cosine similarity
│   └── .env.example                     # Backend environment variable template
└── src/
    ├── App.jsx                          # Host/path routing (Landing vs /app) + lazy-loaded routes
    ├── constants/moods.js               # 20 Islamic psychology moods, intensities & prompts
    ├── data/blogPosts.js                # Starter Tazkiyah Blog essays
    ├── services/                        # Firebase, AI, Blog CMS, Weekly RAG Digest & History services
    ├── utils/                           # Domain routing & reflection section parser
    └── components/                      # LandingPage, WaitlistPage, BlogPage, BlogAdmin, Dashboard, Histories, WeeklyDigest, ComingSoon
```

---

## Local Development

### 1. Frontend
```bash
npm install
```
Create a `.env.local` file in the root directory:
```env
VITE_FIREBASE_API_KEY="your_firebase_web_api_key"
```
In Firebase Console, enable **Email/Password** under Authentication sign-in providers and add each deployed landing-page and app hostname to **Authorized domains**. Configure the password-reset email template and enable email-enumeration protection where available.
Start the Vite dev server (`http://localhost:5173`):
```bash
npm run dev
```

### Cloudflare edge protection

The current site is available on its GitHub Pages URL, which Cloudflare cannot protect without a custom domain. No Cloudflare zone or custom domain is configured yet. To enable edge protection:

1. Register a domain and add it as a zone in Cloudflare.
2. Connect the custom domain to the GitHub Pages site using the DNS target and domain-verification steps shown in GitHub Pages settings; enable Cloudflare proxying only after GitHub has issued the domain's HTTPS certificate.
3. Configure Cloudflare HTTPS, managed WAF rules, bot protection, rate limits, and response security headers for both the landing and app hostnames.
4. Add each custom hostname to Firebase Authentication's authorized domains and verify sign-in and password-reset links on both.

Cloudflare proxy/WAF rules protect requests served through the custom domain; the public `github.io` URL remains a bypass, and browser Firebase SDK traffic goes directly to Firebase rather than through Cloudflare. Keep Firestore rules restrictive and configure Firebase's own abuse protections as well.

### 2. Backend (`server/`)
```bash
cd server
npm install
```
Copy `server/.env.example` to `server/.env` and fill in your credentials:
```env
GROQ_API_KEY="your_groq_api_key"
GROQ_MODEL="openai/gpt-oss-120b"
GEMINI_API_KEY="your_gemini_api_key"
GEMINI_MODEL="gemini-3.8-flash"
AI_PROVIDER="groq"
QURAN_ENV="prelive"
QURAN_CLIENT_ID="your_quran_client_id"
QURAN_CLIENT_SECRET="your_quran_client_secret"
PORT=5000
```
Start the backend (`http://localhost:5000`):
```bash
npm start
```

---

## Documentation Included
- `QalbSense_Technical_Documentation_Full.pdf` — Full platform technical documentation
- `QalbSense_Reflection_AI_Technical_Doc.pdf` — Reflection AI, guardrails, and verification architecture
- `QalbSense_Product_Ideas_and_Roadmap.pdf` — 4-phase product & course roadmap
- `QalbSense_Pre_Launch_Checklist.pdf` — Production launch readiness checklist

---

## Disclaimer
QalbSense is a spiritual reflection and personal development companion grounded in the Qur’an and Sunnah. It is **not** a substitute for licensed medical care, clinical therapy, or emergency mental-health support.
