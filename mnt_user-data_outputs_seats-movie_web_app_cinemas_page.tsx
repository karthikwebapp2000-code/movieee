// @ts-nocheck
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import clsx from "clsx";

async function getData() {
  const cities = await prisma.city.findMany({
    include: {
      cinemas: {
        include: {
          screens: {
            include: {
              _count: { select: { showtimes: true } },
            },
          },
          _count: { select: { screens: true } },
        },
        orderBy: { name: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });
  return cities;
}

export default async function CinemasPage() {
  const cities = await getData();

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Nav */}
      <div className="border-b border-gray-800 px-5 py-3 flex items-center gap-4">
        <a href="/" className="text-white font-black text-lg">
          🎬 seats<span className="text-indigo-400">.movie</span>
        </a>
        <span className="text-gray-600">/</span>
        <span className="text-gray-300 text-sm font-semibold">Cinemas</span>
        <div className="ml-auto">
          <Link href="/explore" className="text-sm text-indigo-400 hover:underline">
            Explore Showtimes →
          </Link>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-5 py-10">
        <div className="mb-8">
          <h1 className="text-white text-3xl font-black mb-2">Cinemas</h1>
          <p className="text-gray-500">
            {cities.reduce((s, c) => s + c.cinemas.length, 0)} cinemas across {cities.length} cities
          </p>
        </div>

        {cities.map((city) => (
          <div key={city.id} className="mb-10">
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-white text-xl font-bold">{city.name}</h2>
              <div className="h-px flex-1 bg-gray-800" />
              <span className="text-gray-600 text-sm">{city.cinemas.length} cinema{city.cinemas.length !== 1 ? "s" : ""}</span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {city.cinemas.map((cinema) => {
                const showtimeCount = cinema.screens.reduce(
                  (s, sc) => s + sc._count.showtimes,
                  0
                );
                const hasImax = cinema.screens.some((sc) => sc.isImax);

                return (
                  <div
                    key={cinema.id}
                    className="bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-white font-bold truncate">{cinema.name}</h3>
                        <p className="text-gray-500 text-xs mt-0.5 truncate">{cinema.address}</p>
                      </div>
                      {hasImax && (
                        <span className="text-[10px] font-black text-indigo-300 bg-indigo-900/40 border border-indigo-800/40 px-1.5 py-0.5 rounded ml-2 shrink-0">
                          IMAX
                        </span>
                      )}
                    </div>

                    <div className="flex gap-3 mb-4 text-xs">
                      <div className="text-center">
                        <p className="text-white font-bold text-lg font-mono">{cinema._count.screens}</p>
                        <p className="text-gray-600">Screens</p>
                      </div>
                      <div className="text-center">
                        <p className={clsx("font-bold text-lg font-mono", showtimeCount > 0 ? "text-green-400" : "text-gray-600")}>
                          {showtimeCount}
                        </p>
                        <p className="text-gray-600">Showtimes</p>
                      </div>
                    </div>

                    {/* Screens list */}
                    <div className="flex flex-col gap-1 mb-4">
                      {cinema.screens.map((screen) => (
                        <div key={screen.id} className="flex items-center justify-between text-xs">
                          <span className="text-gray-400 truncate flex-1">{screen.name}</span>
                          <div className="flex items-center gap-2 shrink-0 ml-2">
                            {screen.isImax && (
                              <span className="text-indigo-400 text-[10px]">IMAX</span>
                            )}
                            <span className="text-gray-600 font-mono">
                              {screen.totalRows}×{screen.totalCols}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <Link
                      href={`/explore?city=${encodeURIComponent(city.name)}`}
                      className={clsx(
                        "block w-full text-center text-sm font-semibold py-2 rounded-lg transition-colors",
                        showtimeCount > 0
                          ? "bg-indigo-600/20 border border-indigo-700/40 text-indigo-300 hover:bg-indigo-600/30"
                          : "bg-gray-800 border border-gray-700 text-gray-500 cursor-default"
                      )}
                    >
                      {showtimeCount > 0 ? "View Showtimes →" : "No showtimes today"}
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* CTA to import */}
        <div className="mt-10 bg-gradient-to-r from-indigo-900/30 to-purple-900/30 border border-indigo-800/40 rounded-2xl p-6 text-center">
          <h3 className="text-white font-bold text-lg mb-2">Don't see your cinema?</h3>
          <p className="text-gray-400 text-sm mb-4">
            Import any seat map manually — works for any cinema in India.
          </p>
          <Link
            href="/import"
            className="inline-block bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-6 py-2.5 rounded-xl transition-colors text-sm"
          >
            Import Seat Map →
          </Link>
        </div>
      </div>
    </div>
  );
}
