import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Test drive preview",
  robots: { index: false, follow: false },
};

export default function TestDrivePreviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
