import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ApplyX AI — Your career workspace",
  description:
    "Keep career opportunities, application progress, and career materials together with ApplyX AI.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
