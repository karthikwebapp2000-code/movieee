# 🎬 seats.movie

**Find your perfect cinema seat in 3D.** Score every seat using real auditorium geometry — horizontal centering, optimal FOV distance, and vertical neck-tilt analysis. Works live with BookMyShow and TicketNew via a Chrome extension.

---

## Monorepo Structure

```
seats-movie/
├── web/          # Next.js 14 App Router + Three.js + Prisma
└── extension/    # Manifest V3 Chrome Extension
```

---

## Quick Start

### 1. Web App

```bash
cd web

# Install dependencies
npm install

# Set up environment
cp .env.example .env
# .env already contains: DATABASE_URL="file:./dev.db"

# Push schema to SQLite
npm run db:push

# Seed with Madurai / Chennai / Bengaluru data
npm run db:seed

# Start dev server
npm run dev
# → http://localhost:3000
```

Open [http://localhost:3000](http://localhost:3000) for the landing page.  
Open [http://localhost:3000/explore](http://localhost:3000/explore) to browse showtimes and 3D seats.

### 2. Chrome Extension

1. Open Chrome → `chrome://extensions`
2. Enable **Developer Mode** (top right)
3. Click **Load unpacked**
4. Select the `extension/` folder

Then visit any BookMyShow or TicketNew seat-selection page — the floating **"View in 3D & Score Seats"** button will appear automatically.

---

## Features

### Web App (`web/`)

| Feature | Details |
|---|---|
| **Filter Bar** | City, Movie, Platform, Date, Ticket Count (1–6) |
| **2D Heatmap** | Score or price colour-coded seat grid with best-block highlighting |
| **3D Auditorium** | Sloped floor, 3D seats, aisle lights, animated screen, mouse-drag look controls |
| **Camera POV** | Click any seat → smooth lerp to that seat's eye position |
| **Seat Scorer** | 0–100 composite score per seat (see formula below) |
| **Best Block Finder** | Top 5 contiguous blocks for N tickets, never crossing aisles |
| **Booking Drawer** | Deep-links to BookMyShow / TicketNew with score breakdown |
| **Extension Sync API** | CORS-enabled POST `/api/sync/seatmap` ingests live seat grids |

### Chrome Extension (`extension/`)

| Feature | Details |
|---|---|
| **Platform Detection** | Auto-detects BookMyShow and TicketNew seat pages |
| **Seat Parser** | Parses live seat layouts (data-attributes + CSS class fallback) |
| **Floating Button** | Injected "View in 3D & Score Seats" FAB |
| **Live Sync** | POSTs normalized seat grid to `localhost:3000/api/sync/seatmap` |
| **Auto-Click** | Optionally clicks the best recommended seats on the booking page |
| **Popup** | Shows server status, seat counts, last synced showtime |

---

## Seat Scoring Formula

```
Score (0–100) = 35% × Horizontal + 40% × Distance + 25% × Vertical
```

### Horizontal Centering (35%)
Gaussian falloff from screen centre. `score = 100 × exp(-3 × (|x| / halfScreen)²)`

### Viewing Distance / FOV (40%)
Based on horizontal field-of-view angle:
- **100** at 38°–44° (SMPTE sweet spot)  
- Linearly decays to **0** below 28° (too far) or above 56° (too close)

### Vertical Neck Tilt (25%)
Based on upward tilt angle to screen centre:
- **100** at ≤10° (THX optimal)  
- Decays to **0** at >30° (painful craning)

---

## Auditorium Geometry

```
                Industry Constants
┌─────────────────────────────────────────┐
│  Row pitch:   1.05 m (std) / 1.10 m (IMAX)  │
│  Seat width:  0.58 m (std) / 0.60 m (IMAX)  │
│  Rake angle:  14° (std)   / 22° (IMAX)       │
│  Screen AR:   1.85:1 (std) / 1.43:1 (IMAX)   │
│  Min throw:   0.5 × screen width             │
└─────────────────────────────────────────┘
```

3D coordinate origin: **screen centre**, floor level.

---

## Database

SQLite via Prisma. Seeded with:

| City | Cinemas |
|---|---|
| Madurai | Vishaal De Mall, INOX Madurai, Vetri Cinemas |
| Chennai | PVR VR Mall, INOX Express Avenue |
| Bengaluru | PVR Forum Nexus Mall |

3 movies: Kalki 2898-AD, Lucky Bhaskar, Singham Again  
12 showtimes with realistic occupied seat clusters

---

## API Routes

| Route | Method | Description |
|---|---|---|
| `/api/meta` | GET | Cities + movies for filter dropdowns |
| `/api/showtimes` | GET | Filtered showtime list |
| `/api/showtime/[id]` | GET | Full showtime detail + seats |
| `/api/sync/seatmap` | POST | Extension seat sync (CORS enabled) |

### POST `/api/sync/seatmap`

```json
{
  "platform": "BOOKMYSHOW",
  "externalId": "abc123",
  "movieTitle": "Kalki 2898-AD",
  "cinemaName": "Vishaal De Mall",
  "cityName": "Madurai",
  "screenName": "Screen 1",
  "startsAt": "2024-06-10T10:00:00.000Z",
  "isImax": false,
  "seats": [
    { "row": 0, "col": 0, "label": "A1", "status": "AVAILABLE", "price": 220 },
    { "row": 0, "col": 1, "label": "A2", "status": "SOLD", "price": 220 }
  ]
}
```

**Response:**
```json
{
  "ok": true,
  "showtimeId": "clxyz...",
  "viewUrl": "/view/clxyz...",
  "seatsIngested": 280
}
```

---

## Tech Stack

### Web
- **Next.js 14** (App Router, Server Components)
- **TypeScript** + strict mode
- **Tailwind CSS** v3
- **Prisma** + SQLite
- **React Three Fiber** + **@react-three/drei** + **Three.js r165**
- **Framer Motion** for the booking drawer
- **Zustand** (available for future state)

### Extension
- **Manifest V3** Chrome Extension
- Vanilla JS content script (no bundler needed)
- Background service worker for tab management + storage

---

## Development Notes

### Adding a new cinema
Edit `web/prisma/seed.ts` and re-run `npm run db:seed`.

### Prisma Studio
```bash
cd web && npm run db:studio
```

### Reset DB
```bash
cd web && rm -f prisma/dev.db && npm run db:push && npm run db:seed
```

### Extension live reload
After editing `extension/` files, go to `chrome://extensions` and click the refresh icon on the seats.movie extension card.

---

## Notes on Extension Parsing

BookMyShow and TicketNew use dynamically rendered React apps that change their class names. The content script uses a **multi-strategy parser**:

1. **Data-attribute strategy** – looks for `data-row`, `data-col`, `data-price`, `data-status`
2. **CSS-class strategy** – walks row containers, identifies sold/available/aisle by class patterns
3. **Positional fallback** – treats the grid as row×col by DOM order

If a site update breaks parsing, update the selectors in `extension/content.js` → `parseBMSSeats()` or `parseTNSeats()`.

---

## License

MIT – not affiliated with BookMyShow or TicketNew.
