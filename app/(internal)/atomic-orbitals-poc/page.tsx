import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StrictMode } from "react";
import OrbitalExplorerPoc from "@/components/orbitals/OrbitalExplorerPoc";
import "../../lab-c2.css";

export const metadata: Metadata = {
  title: "原子軌域探索器（技術 PoC）｜Kakau Lab",
  robots: { index: false, follow: false },
};

/** Phase 0 proof of concept: development only, 404 in production builds, absent from the registry. */
export default function AtomicOrbitalsPocPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <StrictMode>
      <OrbitalExplorerPoc />
    </StrictMode>
  );
}
