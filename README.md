# 🎬 seats.movie

**Find your perfect cinema seat in 3D.** Score every seat using real auditorium geometry — horizontal centering, optimal FOV distance, and vertical neck-tilt analysis. Standalone web app — no browser extension required.

**Stack:** Next.js 14 · React Three Fiber · Firebase Firestore · Cloudflare Pages · GitHub Actions

---

## Quick Start (Local Dev)

### 1. Clone & install

```bash
git clone https://github.com/YOUR_USERNAME/seats-movie.git
cd seats-movie/web
npm install --legacy-peer-deps
```

### 2. Set up Firebase

1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Create project → **seats-movie**
3. Enable **Firestore** → production mode → region `asia-south1`
4. **Project Settings → Service Accounts → Generate new private key**
5. Save the downloaded JSON as `web/service-account.json` *(never commit this)*

### 3. Configure environment

```bash
cp .env.example .env.local
```

Edit `.env.local` with values from your `service-account.json`:

```env
FIREBASE_PROJECT_ID=seats-movie-xxxxx
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nABC...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@seats-movie-xxxxx.iam.gserviceaccount.com
```

### 4. Seed Firestore

```bash
npx ts-node --esm lib/seed-firebase.ts
```

This writes: 3 cities · 6 cinemas · 9 screens · 12 showtimes · ~3,000 seats

### 5. Start dev server

```bash
npm run dev
# → http://localhost:3000
```

---

## Project Structure

```
seats-movie/
├── .github/
│   └── workflows/deploy.yml      # CI/CD → Cloudflare Pages
├── web/
│   ├── app/
│   │   ├── page.tsx              # Landing page (ISR, 60s)
│   │   ├── explore/page.tsx      # Showtime browser + seat maps
│   │   ├── import/page.tsx       # Manual seat grid editor
│   │   ├── cinemas/page.tsx      # Cinema directory
│   │   ├── view/[showtimeId]/    # Direct showtime view
│   │   └── api/
│   │       ├── meta/             # GET cities + movies
│   │       ├── showtimes/        # GET filtered showtimes
│   │       ├── showtime/[id]/    # GET showtime + seats
│   │       └── sync/seatmap/     # POST seat grid (CORS)
│   ├── components/
│   │   ├── Auditorium3D.tsx      # Three.js 3D scene
│   │   ├── SeatMap2D.tsx         # Interactive 2D heatmap
│   │   ├── FilterBar.tsx         # City/Movie/Platform filters
│   │   ├── BookingDrawer.tsx     # Framer Motion booking panel
│   │   └── ScoreBadge.tsx        # Score ring + badge
│   ├── lib/
│   │   ├── firebase.ts           # Admin SDK singleton
│   │   ├── firestore.ts          # Full data access layer
│   │   ├── seed-firebase.ts      # One-time seed script
│   │   ├── hallEstimator.ts      # 3D geometry engine
│   │   ├── scoring.ts            # 0-100 seat scorer
│   │   └── types.ts              # Shared TypeScript types
│   ├── hooks/useShowtime.ts      # Data + scoring + selection state
│   ├── wrangler.toml             # Cloudflare Pages config
│   └── next.config.ts
└── .gitignore
```

---

## Pages

| URL | Description |
|---|---|
| `/` | Landing page with live stats from Firestore |
| `/explore` | Browse showtimes, 2D heat map, 3D auditorium |
| `/import` | Draw any seat layout manually, then score it |
| `/cinemas` | All cinemas grouped by city |
| `/view/[id]` | Direct link to a scored showtime |

---

## Seat Scoring Formula

```
Score (0–100) = 35% × Horizontal + 40% × Distance + 25% × Vertical
```

| Component | Weight | Method |
|---|---|---|
| Horizontal Centering | 35% | Gaussian falloff from screen centre |
| Viewing Distance / FOV | 40% | Optimal 38°–44° per SMPTE; decays outside 28°–56° |
| Vertical Neck Tilt | 25% | THX ≤15° ideal; decays beyond 30° |

---

## Auditorium Geometry (hallEstimator.ts)

| Parameter | Standard | IMAX |
|---|---|---|
| Row pitch | 1.05 m | 1.10 m |
| Seat width | 0.58 m | 0.60 m |
| Rake angle | 14° | 22° |
| Screen aspect | 1.85:1 | 1.43:1 |
| Min throw | 0.5 × screen width | 0.5 × screen width |

---

## Deployment: GitHub + Cloudflare Pages + Firebase

### Prerequisites

| Tool | Setup |
|---|---|
| GitHub repo | Push this code |
| Firebase project | Firestore in `asia-south1` |
| Cloudflare account | Free plan sufficient |

### Step 1 — Push to GitHub

```bash
git init && git add . && git commit -m "initial"
git remote add origin https://github.com/YOU/seats-movie.git
git push -u origin main
```

### Step 2 — Cloudflare Pages

1. [dash.cloudflare.com](https://dash.cloudflare.com) → Workers & Pages → Create → Pages → Connect to Git
2. Select your repo
3. Build settings:

| Setting | Value |
|---|---|
| Framework preset | Next.js |
| Build command | `cd web && npm install --legacy-peer-deps && npx @cloudflare/next-on-pages` |
| Build output | `web/.vercel/output/static` |

4. Environment variables (all marked **Encrypted**):

```
FIREBASE_PROJECT_ID     = seats-movie-xxxxx
FIREBASE_PRIVATE_KEY    = -----BEGIN PRIVATE KEY-----\n...
FIREBASE_CLIENT_EMAIL   = firebase-adminsdk-xxx@...
NODE_ENV                = production
```

### Step 3 — GitHub Secrets (for CI)

Repo → Settings → Secrets → Actions:

| Secret | Source |
|---|---|
| `FIREBASE_PROJECT_ID` | service-account.json |
| `FIREBASE_PRIVATE_KEY` | service-account.json |
| `FIREBASE_CLIENT_EMAIL` | service-account.json |
| `CLOUDFLARE_API_TOKEN` | Cloudflare → My Profile → API Tokens → "Edit Cloudflare Workers" template |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare dashboard right sidebar |

After this, every push to `main` auto-deploys.

### Step 4 — Custom Domain (optional)

Cloudflare Pages → your project → Custom domains → Add `seats.movie`
HTTPS is automatic.

---

## POST `/api/sync/seatmap`

Accepts seat grids from any source (manual import, scripts, extension):

```json
{
  "platform":   "BOOKMYSHOW",
  "externalId": "abc123",
  "movieTitle": "Kalki 2898-AD",
  "cinemaName": "Vishaal De Mall",
  "cityName":   "Madurai",
  "screenName": "Screen 1",
  "startsAt":   "2024-06-10T10:00:00.000Z",
  "isImax":     false,
  "seats": [
    { "row": 0, "col": 0, "label": "A1", "status": "AVAILABLE", "price": 220 },
    { "row": 0, "col": 1, "label": "A2", "status": "SOLD",      "price": 220 }
  ]
}
```

**Response:**
```json
{
  "ok": true,
  "showtimeId": "abc123xyz",
  "viewUrl": "/view/abc123xyz",
  "seatsIngested": 280
}
```

---

## Cost (all free tiers)

| Service | Free Limit | Expected Usage |
|---|---|---|
| Cloudflare Pages | Unlimited requests, 500 builds/mo | ✅ Free |
| Firebase Firestore | 50K reads, 20K writes/day | ✅ Free |
| GitHub Actions | 2,000 min/month | ✅ Free |
| **Total** | | **₹0/month** |

---

## License

MIT · Not affiliated with BookMyShow or TicketNew.
