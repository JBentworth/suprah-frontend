import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Test drive agreement",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function TestDriveLayout({ children }: { children: React.ReactNode }) {
  return children;
}
