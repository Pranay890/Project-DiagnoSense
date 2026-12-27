import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "DiagnoSense | Health assistant",
  description: "Explore lab reports, symptoms and health questions with inspectable sources.",
  other: { "page-type": "software", "site-kind": "software" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-type="software">
      <body>{children}</body>
    </html>
  );
}
