import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import ConicalPendulumLab from "@/components/ConicalPendulumLab";
import "../../lab-c2.css";
import "../../spring-oscillator.css";
import "../../conical-pendulum.css";

const title = "Conical Pendulum | Kakau Lab";
const description = "Open the angle of a swinging bob and watch the string, radius and period change together.";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/en/conical-pendulum",
    languages: { "zh-TW": "/conical-pendulum", en: "/en/conical-pendulum", "x-default": "/conical-pendulum" },
  },
  ...socialMetadata({ title, description, locale: "en_US" }),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const params = await searchParams;
  return <ConicalPendulumLab share={params.s} locale="en" />;
}
