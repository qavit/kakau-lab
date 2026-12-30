import { ORBITAL_MODEL_VERSION } from "@/models/orbitals";
import styles from "./OrbitalLab.module.css";

const REFERENCES = [
  ["OpenStax, Chemistry 2e, §6.3 Development of Quantum Theory", "https://openstax.org/books/chemistry-2e/pages/6-3-development-of-quantum-theory"],
  ["OpenStax, University Physics Volume 3, §8.1 The Hydrogen Atom", "https://openstax.org/books/university-physics-volume-3/pages/8-1-the-hydrogen-atom"],
  ["NIST DLMF, §18.39 Orthogonal polynomials: applications in the physical sciences（徑向波函數）", "https://dlmf.nist.gov/18.39"],
  ["NIST DLMF, §14.30 Spherical and spheroidal harmonics（角度部分）", "https://dlmf.nist.gov/14.30"],
  ["NIST CODATA, Bohr radius", "https://physics.nist.gov/cgi-bin/cuu/Value?bohrrada0"],
  ["NIST CODATA, Rydberg constant times hc in eV", "https://physics.nist.gov/cgi-bin/cuu/Value?rydhcev"],
] as const;

export default function ModelInfo() {
  return (
    <div className={styles.info}>
      <p>開發中版本：科學與教學內容尚未經教師審查。</p>
      <details>
        <summary>模型假設、限制與參考來源</summary>
        <p>假設：氫原子只有一個電子（Z = 1）；不考慮相對論效應與自旋；原子核是無限重的點電荷。長度單位是波耳半徑 a₀。</p>
        <p>計算：波函數是薛丁格方程式的解析解，由徑向函數乘上取實數值的角度函數。實數軌域不一定有單一的磁量子數：p 的 x、y 與 z² 以外的 d 軌域，都是 +|m<sub>ℓ</sub>| 與 −|m<sub>ℓ</sub>| 的等權組合。</p>
        <p>點雲：每一點依 |ψ|² 獨立抽出，所有點大小與透明度相同。點由電腦產生，不是實驗資料，也不代表電子的軌跡或隨時間的變化。</p>
        <p>等值面：機率密度相等的曲面。包覆機率是在它圍住的區域內找到電子的機率；數值誤差估計列在「進階」。</p>
        <p>距離：最可能半徑是徑向機率分布 P(r) = r²R² 的最大值位置；平均距離是 r 的期望值；徑向節面是 R = 0 的球面，不計原子核與無限遠。</p>
        <p>限制：只有 n ≤ 3 的 14 個軌域。不適用於多電子原子，也不模擬能階躍遷、外加電磁場或時間演化。</p>
        <p data-testid="model-version">模型版本：<code>{ORBITAL_MODEL_VERSION}</code>。同一版本、軌域與種子，取樣結果固定，所以分享連結能重現相同的點。</p>
        <p>參考來源</p>
        <ul>{REFERENCES.map(([name, url]) => <li key={url}><a href={url} rel="noreferrer" target="_blank">{name}</a></li>)}</ul>
      </details>
    </div>
  );
}
