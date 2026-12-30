import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import BankedTurnLab from "@/components/BankedTurnLab";
import "../../lab-c2.css";
import "../../spring-oscillator.css";
import "../../banked-turn.css";

const title = "Banked Curve | Kakau Lab";
const description = "Change radius, bank angle and speed and watch the normal force and friction turn the car.";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/en/banked-turn",
    languages: { "zh-TW": "/banked-turn", en: "/en/banked-turn", "x-default": "/banked-turn" },
  },
  ...socialMetadata({ title, description, locale: "en_US" }),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const params = await searchParams;
  return <BankedTurnLab share={params.s} locale="en" />;
}
