import { getCitiesWithCinemas } from "@/lib/firestore";
import Link from "next/link";
import clsx from "clsx";

export const revalidate = 60;

export default async function CinemasPage() {
  let cities: Awaited<ReturnType<typeof getCitiesWithCinemas>> = [];
  try {
    cities = await getCitiesWithCinemas();
  } catch (e) {
    console.error("Cinemas page error:", e);
  }

  const totalCinemas = cities.reduce((s, c) => s + c.cinemas.length, 0);

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Nav */}
      <div className="border-b border-gray-800 px-5 py-3 flex items-center gap-4">
        <a href="/" className="text-white font-black text-lg">
          🎬 seats<span className="text-indigo-400">.movie</span>
        </a>
        <span className="text-gray-700">/</span>
        <span className="text-gray-300 text-sm font-semibold">Cinemas</span>
        <div className="ml-auto flex items-center gap-3">
          <Link href="/explore" className="text-sm text-indigo-400 hover:underline">Explore Showtimes →</Link>
          <Link href="/import"  className="text-sm text-gray-400 hover:text-gray-200">Import →</Link>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-5 py-10">
        <div className="mb-8">
          <h1 className="text-white text-3xl font-black mb-2">Cinemas</h1>
          <p className="text-gray-500 text-sm">
            {totalCinemas} cinemas across {cities.length} cities
          </p>
        </div>

        {cities.length === 0 && (
          <div className="text-center py-16 text-gray-600">
            <p className="text-lg mb-2">No cinemas found</p>
            <p className="text-sm">Run the seed script to populate Firestore.</p>
          </div>
        )}

        {cities.map((city) => (
          <div key={city.id} className="mb-10">
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-white text-xl font-bold">{city.name}</h2>
              <div className="h-px flex-1 bg-gray-800" />
              <span className="text-gray-600 text-sm">{city.cinemas.length} cinema{city.cinemas.length !== 1 ? "s" : ""}</span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {city.cinemas.map((cinema) => {
                const showtimeCount = cinema.screens.reduce((s: number, sc: any) => s + sc.showtimeCount, 0);
                const hasImax = cinema.screens.some((sc: any) => sc.isImax);

                return (
                  <div key={cinema.id} className="bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition-colors flex flex-col">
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

                    <div className="flex gap-4 mb-4">
                      <div className="text-center">
                        <p className="text-white font-black text-xl font-mono">{cinema.screens.length}</p>
                        <p className="text-gray-600 text-xs">Screens</p>
                      </div>
                      <div className="text-center">
                        <p className={clsx("font-black text-xl font-mono", showtimeCount > 0 ? "text-green-400" : "text-gray-600")}>
                          {showtimeCount}
                        </p>
                        <p className="text-gray-600 text-xs">Showtimes</p>
                      </div>
                    </div>

                    {/* Screen list */}
                    <div className="flex flex-col gap-1 mb-4 flex-1">
                      {cinema.screens.map((screen: any) => (
                        <div key={screen.id} className="flex items-center justify-between text-xs py-0.5">
                          <span className="text-gray-400 truncate flex-1 mr-2">{screen.name}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            {screen.isImax && <span className="text-indigo-400">IMAX</span>}
                            <span className="text-gray-600 font-mono">{screen.totalRows}×{screen.totalCols}</span>
                            {screen.showtimeCount > 0 && (
                              <span className="text-green-600">{screen.showtimeCount}×</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <Link
                      href={`/explore?city=${encodeURIComponent(city.name)}`}
                      className={clsx(
                        "block w-full text-center text-sm font-semibold py-2 rounded-lg transition-colors mt-auto",
                        showtimeCount > 0
                          ? "bg-indigo-600/20 border border-indigo-700/40 text-indigo-300 hover:bg-indigo-600/30"
                          : "bg-gray-800 border border-gray-700 text-gray-600 cursor-default pointer-events-none"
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

        {/* CTA */}
        <div className="mt-10 bg-gradient-to-r from-indigo-900/30 to-purple-900/30 border border-indigo-800/40 rounded-2xl p-6 text-center">
          <h3 className="text-white font-bold text-lg mb-2">Don't see your cinema?</h3>
          <p className="text-gray-400 text-sm mb-4">Import any seat map manually — works for any cinema in India.</p>
          <Link href="/import" className="inline-block bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-6 py-2.5 rounded-xl transition-colors text-sm">
            Import Seat Map →
          </Link>
        </div>
      </div>
    </div>
  );
}
