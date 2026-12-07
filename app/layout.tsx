import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";

export const metadata: Metadata = {
  title: "Showroom — CRM for car sales",
  description: "All-in-one CRM, email, calendar, file vault, and TurboPass verification for car sales",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="flex min-h-screen">
          <Sidebar />
          <main className="flex-1 min-w-0 px-6 py-6 lg:px-10">{children}</main>
        </div>
      </body>
    </html>
  );
}
