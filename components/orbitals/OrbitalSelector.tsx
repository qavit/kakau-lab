"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { ORBITALS, SHELLS, findOrbital, type OrbitalEntry } from "@/models/orbitals";
import styles from "./OrbitalLab.module.css";

type Props = { orbitalId: string; onSelect: (id: string) => void };

export function OrbitalName({ symbol, subscript }: Pick<OrbitalEntry, "symbol" | "subscript">) {
  return <>{symbol}{subscript && <sub>{subscript}</sub>}</>;
}

const energy = (value: number) => `${value.toFixed(2).replace("-", "−")} eV`;
const plainName = ({ symbol, subscript }: OrbitalEntry) => `${symbol} ${subscript}`.trim();

/** One-line selector for when the panel is closed. */
export function CompactSelector({ orbitalId, onSelect }: Props) {
  return (
    <select className={styles.compact} aria-label="軌域" value={orbitalId} onChange={(event) => onSelect(event.target.value)}>
      {SHELLS.map(({ n, energyEv }) => (
        <optgroup key={n} label={`n = ${n}，${energy(energyEv)}`}>
          {ORBITALS.filter((orbital) => orbital.n === n).map((orbital) => <option key={orbital.id} value={orbital.id}>{plainName(orbital)}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

/** Shell → subshell → orbital. Shells fold independently; folding never changes the orbital on display. */
export default function OrbitalSelector({ orbitalId, onSelect }: Props) {
  const selected = findOrbital(orbitalId);
  const [open, setOpen] = useState<readonly number[]>([selected.n]);
  const [shownShell, setShownShell] = useState(selected.n);
  // Reaching another shell from elsewhere (compact selector, reset) opens it, so the choice is in view.
  if (shownShell !== selected.n) {
    setShownShell(selected.n);
    if (!open.includes(selected.n)) setOpen([...open, selected.n]);
  }

  return (
    <nav className={styles.selector} aria-label="選擇軌域">
      <h2>選擇軌域</h2>
      {SHELLS.map(({ n, energyEv, subshells }) => {
        const expanded = open.includes(n);
        return (
          <section key={n} className={styles.shell} aria-labelledby={`shell-${n}`}>
            <h3>
              <button id={`shell-${n}`} type="button" className={styles.fold} aria-expanded={expanded} aria-controls={`shell-${n}-orbitals`}
                onClick={() => setOpen(expanded ? open.filter((shell) => shell !== n) : [...open, n])}>
                <ChevronDown size={16} aria-hidden />
                <span>n = {n} 殼層<small>{energy(energyEv)}，{n * n} 個軌域</small></span>
                {!expanded && n === selected.n && <em>目前 <OrbitalName {...selected} /></em>}
              </button>
            </h3>
            <div id={`shell-${n}-orbitals`} className={styles.subshells} hidden={!expanded}>
              {subshells.map(({ label, orbitals }) => (
                <div key={label} className={styles.subshell} role="group" aria-label={`${label} 副殼層`}>
                  <span aria-hidden="true">{label}</span>
                  <div>
                    {orbitals.map((orbital) => (
                      <button key={orbital.id} type="button" data-orbital={orbital.id} aria-pressed={orbital.id === orbitalId}
                        aria-label={plainName(orbital)} onClick={() => onSelect(orbital.id)}>
                        {orbital.subscript || orbital.symbol}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </nav>
  );
}
