"use client";

import { MathErrorBoundary, Tex, TexBlock, useMathStatus } from "@/components/math/MathJax";
import { UCM_MODEL_VERSION } from "@/lib/science/circularMotion";
import type { UcmCopy } from "./copy";

function Warning({ copy }: { copy: UcmCopy }) {
  return useMathStatus() === "error" ? <p className="theory-math-warning">{copy.warnings.mathFailed}</p> : null;
}

export default function TheoryNotes({ copy }: { copy: UcmCopy }) {
  const t = copy.theory;
  return (
    <div className="theory-body">
      <Warning copy={copy} />
      <p>{t.model}：<code>{UCM_MODEL_VERSION}</code></p>
      <h3>{t.assumptionsTitle}</h3>
      <ul>{t.assumptions.map((line) => <li key={line}>{line}</li>)}</ul>
      <h3>{t.equationsTitle}</h3>
      <MathErrorBoundary fallback={<pre>{"v = \\omega R,  a = \\omega^2 R = v^2 / R,  T = 2\\pi / |\\omega|"}</pre>}>
        <TexBlock>{"\\vec r = R(\\cos\\theta,\\ \\sin\\theta),\\quad \\theta = \\theta_0 + \\omega t"}</TexBlock>
        <TexBlock>{"\\vec v = \\omega R(-\\sin\\theta,\\ \\cos\\theta),\\quad |\\vec v| = |\\omega| R"}</TexBlock>
        <TexBlock>{"\\vec a = -\\omega^2 \\vec r,\\quad |\\vec a| = \\omega^2 R = \\dfrac{v^2}{R},\\quad T = \\dfrac{2\\pi}{|\\omega|}"}</TexBlock>
        <TexBlock>{"|\\Delta\\vec v| = 2v\\,\\left|\\sin\\dfrac{\\omega\\,\\Delta t}{2}\\right|"}</TexBlock>
      </MathErrorBoundary>
      <h3>{t.limitTitle}</h3>
      <p>{t.limitText}</p>
      <h3>{t.symbols}</h3>
      <div className="theory-table-scroll">
        <table className="theory-symbols">
          <thead><tr><th scope="col">{t.symbol}</th><th scope="col">{t.name}</th><th scope="col">{t.unit}</th></tr></thead>
          <tbody>{t.rows.map(([symbol, name, unit]) => <tr key={symbol}><th scope="row"><Tex>{symbol}</Tex></th><td>{name}</td><td>{unit}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
