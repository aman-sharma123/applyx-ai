import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ApplyX AI — A clearer next career move",
  description:
    "Understand job opportunities, connect them to your experience, and choose a clearer next step with ApplyX AI.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
