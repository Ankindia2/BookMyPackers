import Link from "next/link";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prowider Mini Lead Distribution",
  description: "Lead distribution assignment with quota-safe provider allocation."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <Link href="/" className="brand">
            Prowider Mini Leads
          </Link>
          <nav className="nav">
            <Link href="/request-service">Request Service</Link>
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/test-tools">Test Tools</Link>
          </nav>
        </header>
        <main className="page-shell">{children}</main>
      </body>
    </html>
  );
}
