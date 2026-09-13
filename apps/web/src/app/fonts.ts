import { Inter } from "next/font/google";

// Dala's spec calls for a single typeface (PPNeueMontreal, sub: Inter)
// across every context — display headlines and body copy alike, with
// weight 200 for body and weight 400 for headings carrying the hierarchy
// through scale, not boldness. One font object, one CSS variable; globals.css
// aliases --font-mono/--font-body to it too.
export const displayFont = Inter({
  subsets: ["latin"],
  weight: ["200", "400", "600", "700"],
  variable: "--font-display",
});
