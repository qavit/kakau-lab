"use client";

import { useState } from "react";
import { SHELLS, findOrbital, type OrbitalEntry } from "@/models/orbitals";
import styles from "./OrbitalLab.module.css";

export function OrbitalName({ symbol, subscript }: Pick<OrbitalEntry, "symbol" | "subscript">) {
  return <>{symbol}{subscript && <sub>{subscript}</sub>}</>;
}

/**
 * Shell → subshell → orbital. Wide layouts show the whole tree; narrow ones show one shell at a time,
 * picked with the shell buttons. Browsing another shell does not change the orbital on display.
 */
export default function OrbitalSelector({ orbitalId, onSelect }: { orbitalId: string; onSelect: (id: string) => void }) {
  const { n: selected } = findOrbital(orbitalId);
  const [browsed, setBrowsed] = useState(selected);

  return (
    <nav className={styles.selector} aria-label="選擇軌域">
      <h2>選擇軌域</h2>
      <div className={styles.shellTabs} role="group" aria-label="殼層">
        {SHELLS.map(({ n }) => <button key={n} type="button" aria-pressed={n === browsed} onClick={() => setBrowsed(n)}>n = {n}</button>)}
      </div>
      {SHELLS.map(({ n, energyEv, subshells }) => (
        <section key={n} className={styles.shell} data-browsed={n === browsed} aria-labelledby={`shell-${n}`}>
          <h3 id={`shell-${n}`}>n = {n} 殼層<span>{energyEv.toFixed(2).replace("-", "−")} eV，{n * n} 個軌域</span></h3>
          {subshells.map(({ label, orbitals }) => (
            <div key={label} className={styles.subshell} role="group" aria-label={`${label} 副殼層`}>
              <span aria-hidden="true">{label}</span>
              <div>
                {orbitals.map((orbital) => (
                  <button key={orbital.id} type="button" data-orbital={orbital.id} aria-pressed={orbital.id === orbitalId}
                    aria-label={`${orbital.symbol} ${orbital.subscript}`.trim()} onClick={() => { setBrowsed(n); onSelect(orbital.id); }}>
                    {orbital.subscript || orbital.symbol}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </nav>
  );
}
