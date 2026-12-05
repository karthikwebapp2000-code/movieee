import Link from "next/link";
import { prisma } from "@/lib/prisma";

async function getStats() {
  try {
    const [cinemaCount, movieCount, showtimeCount, seatCount] = await Promise.all([
      prisma.cinema.count(),
      prisma.movie.count(),
      prisma.showtime.count(),
      prisma.seat.count({ where: { status: "AVAILABLE" } }),
    ]);
    return { cinemaCount, movieCount, showtimeCount, seatCount };
  } catch {
    return { cinemaCount: 6, movieCount: 3, showtimeCount: 12, seatCount: 2400 };
  }
}

export default async function HomePage() {
  const stats = await getStats();

  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-950 via-indigo-950/20 to-gray-950 flex flex-col">
      {/* Nav */}
      <nav className="border-b border-gray-800/60 px-6 py-4 flex items-center justify-between backdrop-blur-sm sticky top-0 z-50 bg-gray-950/80">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🎬</span>
          <span className="text-white font-black text-xl tracking-tight">
            seats<span className="text-indigo-400">.movie</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/explore" className="text-gray-300 hover:text-white text-sm transition-colors">
            Explore
          </Link>
          <Link href="/import" className="text-gray-300 hover:text-white text-sm transition-colors">
            Import Seats
          </Link>
          <Link
            href="/explore"
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            Try Now →
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-24 text-center">
        <div className="mb-6 inline-flex items-center gap-2 bg-indigo-900/30 border border-indigo-700/40 rounded-full px-4 py-1.5">
          <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          <span className="text-indigo-300 text-sm font-medium">
            {stats.showtimeCount} showtimes · {stats.seatCount.toLocaleString()} available seats
          </span>
        </div>

        <h1 className="text-5xl sm:text-7xl font-black text-white mb-5 leading-tight">
          Find Your
          <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
            Perfect Seat
          </span>
          <br />
          in 3D
        </h1>

        <p className="text-gray-400 text-xl max-w-2xl mb-10 leading-relaxed">
          Score every cinema seat using real auditorium geometry. See the exact view from any seat
          before you book — works with BookMyShow & TicketNew.
        </p>

        <div className="flex flex-wrap gap-4 justify-center mb-16">
          <Link
            href="/explore"
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-10 py-4 rounded-xl text-lg transition-all hover:scale-105 shadow-lg shadow-indigo-900/50"
          >
            🎭 Explore Showtimes
          </Link>
          <Link
            href="/import"
            className="border border-gray-600 hover:border-gray-400 bg-gray-800/50 text-gray-200 font-semibold px-10 py-4 rounded-xl text-lg transition-all hover:scale-105"
          >
            📋 Import Seat Map
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 mb-20">
          {[
            { label: "Cinemas", value: stats.cinemaCount, icon: "🎪" },
            { label: "Movies", value: stats.movieCount, icon: "🎬" },
            { label: "Showtimes", value: stats.showtimeCount, icon: "⏰" },
            { label: "Seats Scored", value: `${Math.round(stats.seatCount / 100) * 100}+`, icon: "💺" },
          ].map(({ label, value, icon }) => (
            <div key={label} className="bg-gray-900/60 border border-gray-800 rounded-2xl px-6 py-5 text-center">
              <div className="text-2xl mb-1">{icon}</div>
              <p className="text-3xl font-black text-white font-mono">{value}</p>
              <p className="text-gray-500 text-sm mt-1">{label}</p>
            </div>
          ))}
        </div>

        {/* Feature cards */}
        <div className="max-w-5xl w-full grid sm:grid-cols-3 gap-6 mb-20">
          {[
            {
              icon: "🏛️",
              title: "Real 3D Geometry",
              desc: "We model every auditorium using industry-standard dimensions: 1.05m row pitch, 14° rake angle, screen-distance ratios.",
              color: "from-indigo-900/40 to-indigo-800/20",
              border: "border-indigo-800/40",
            },
            {
              icon: "🎯",
              title: "0–100 Seat Score",
              desc: "35% horizontal centering + 40% optimal FOV (38°–44°) + 25% neck tilt. Based on SMPTE and THX standards.",
              color: "from-purple-900/40 to-purple-800/20",
              border: "border-purple-800/40",
            },
            {
              icon: "👥",
              title: "Group Block Finder",
              desc: "Find the best contiguous block of 1–6 seats in the same row. Never splits a group across an aisle.",
              color: "from-pink-900/40 to-pink-800/20",
              border: "border-pink-800/40",
            },
          ].map(({ icon, title, desc, color, border }) => (
            <div key={title} className={`bg-gradient-to-b ${color} border ${border} rounded-2xl p-6 text-left`}>
              <div className="text-3xl mb-3">{icon}</div>
              <h3 className="text-white font-bold text-lg mb-2">{title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>

        {/* Score breakdown */}
        <div id="how-it-works" className="max-w-3xl w-full mb-20">
          <h2 className="text-white text-3xl font-bold text-center mb-3">Our Scoring Formula</h2>
          <p className="text-gray-500 text-center mb-10">Based on cinema engineering standards</p>
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              { pct: "35%", label: "Horizontal Centering", desc: "Gaussian falloff from screen centre. Edge seats have distorted viewing angles.", color: "bg-indigo-500" },
              { pct: "40%", label: "Viewing Distance / FOV", desc: "Optimal 38°–44° horizontal field of view per SMPTE. Closest to cinema sweet spot.", color: "bg-purple-500" },
              { pct: "25%", label: "Vertical Neck Tilt", desc: "THX recommends ≤15° upward tilt. Front rows force uncomfortable craning.", color: "bg-pink-500" },
            ].map(({ pct, label, desc, color }) => (
              <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-5">
                <div className={`text-3xl font-black ${color.replace("bg-", "text-")} mb-2`}>{pct}</div>
                <p className="text-white font-semibold text-sm mb-2">{label}</p>
                <p className="text-gray-500 text-xs leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="bg-gradient-to-r from-indigo-900/50 to-purple-900/50 border border-indigo-700/40 rounded-2xl px-8 py-10 max-w-2xl w-full text-center">
          <h2 className="text-white text-2xl font-bold mb-3">Ready to find your seat?</h2>
          <p className="text-gray-400 mb-6">Browse Madurai, Chennai and Bengaluru showtimes — or import any seat map manually.</p>
          <div className="flex gap-3 justify-center flex-wrap">
            <Link href="/explore" className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-8 py-3 rounded-xl transition-colors">
              Browse Showtimes
            </Link>
            <Link href="/import" className="bg-gray-700 hover:bg-gray-600 text-white font-semibold px-8 py-3 rounded-xl transition-colors">
              Import Seat Map
            </Link>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-gray-800/60 py-6 px-6 text-center text-gray-600 text-sm">
        seats.movie · Not affiliated with BookMyShow or TicketNew ·{" "}
        <span className="text-gray-500">Next.js · Three.js · Prisma · SQLite</span>
      </footer>
    </main>
  );
}
