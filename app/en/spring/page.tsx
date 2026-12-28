import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import SpringLab from "@/components/SpringLab";
import "../../lab-c2.css";
import "../../spring.css";

const title = "Horizontal Spring Oscillator | Kakau Lab";
const description = "Pull or throw a block on a spring and watch it write its own displacement record.";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/en/spring",
    languages: { "zh-TW": "/spring", en: "/en/spring", "x-default": "/spring" },
  },
  ...socialMetadata({ title, description, locale: "en_US" }),
};

export default function Page() {
  return <SpringLab locale="en" />;
}
