import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "seats.movie – Find Your Perfect Cinema Seat in 3D", template: "%s · seats.movie" },
  description:
    "Score every cinema seat in 3D using real auditorium geometry. Optimal FOV, horizontal centering, and neck-tilt analysis. Works for any cinema — BookMyShow, TicketNew, or manual import.",
  keywords: ["cinema seats", "movie tickets", "seat scorer", "3D auditorium", "BookMyShow", "TicketNew", "best seats"],
  openGraph: {
    title: "seats.movie – Find Your Perfect Seat",
    description: "Score every cinema seat in 3D before you book.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#05051a",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
