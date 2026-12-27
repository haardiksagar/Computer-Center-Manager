import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Computer Center — Student & Fee Manager",
  description: "Student records, course enrollment counts, and monthly fee tracking"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
