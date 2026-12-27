import type { Metadata } from "next";
import Link from "next/link";
import { ThemeChoice } from "@/components/theme";

export const metadata: Metadata = { title: "Settings" };

export default function Settings() {
  return (
    <>
      <p className="crumb"><Link href="/more">More</Link></p>
      <h1>Settings</h1>
      <ThemeChoice />
      <p className="muted">Saved on this device.</p>
    </>
  );
}
