/** What the page says about its own model: formulas, what is left out, and how far it was checked. */
import type { ReactNode } from "react";
import { BINDING_ENERGY_EV, RYDBERG_HYDROGEN_PER_M } from "@/lib/science/hydrogenSpectrum";
import { MAX_UPPER } from "@/models/hydrogen-spectrum";
import { rich } from "./math";
import type { Tr } from "./shared";

const B = BINDING_ENERGY_EV.toFixed(4);
const RH = (RYDBERG_HYDROGEN_PER_M / 1e7).toFixed(6);

export function theory(tr: Tr): ReactNode[] {
  const item = (title: string, text: string) => <><strong>{title}</strong>{tr("：", ": ")}{rich(text)}</>;
  return [
    tr("開發中版本：科學與教學內容尚未經教師審查。", "Development version: the science and teaching content has not yet been reviewed by a teacher."),
    item(tr("模型", "Model"), tr("氫原子（¹H）的總體結構能階，計入約化質量，不含精細結構。模型只計算譜線的位置。", "Gross-structure energy levels of the hydrogen atom (¹H), with the reduced mass and without fine structure. It calculates only where the lines are.")),
    item(tr("能階", "Levels"), tr(`{E}_{n} = −{h}{c}{R}_[H] / {n}² = −${B} eV / {n}²。`, `{E}_{n} = −{h}{c}{R}_[H] / {n}² = −${B} eV / {n}².`)),
    item(tr("里德伯公式", "Rydberg formula"), tr(`1 / {λ} = {R}_[H] (1 / {n}_[低]² − 1 / {n}_[高]²)，{R}_[H] = {R}_[∞] / (1 + {m}_[e] / {m}_[p]) = ${RH} × 10⁷ |m⁻¹|。`, `1 / {λ} = {R}_[H] (1 / {n}_[low]² − 1 / {n}_[high]²), with {R}_[H] = {R}_[∞] / (1 + {m}_[e] / {m}_[p]) = ${RH} × 10⁷ |m⁻¹|.`)),
    item(tr("光子", "Photon"), tr("{E} = {h}{f} = {h}{c} / {λ}，等於兩個能階的能量差。原子放出光子時的反衝能量太小，沒有計入。", "{E} = {h}{f} = {h}{c} / {λ}, equal to the difference between the two levels. The recoil energy of the atom is too small to matter and is left out.")),
    item(tr("真空與空氣", "Vacuum and air"), tr("圖和讀值都用真空波長。另列的空氣波長適用於 15 °C、101 325 Pa 的乾燥空氣，由 NIST 採用的折射率公式換算，只列 200–2000 nm。", "The drawings and readings use vacuum wavelengths. The air wavelength listed beside them is for dry air at 15 °C and 101 325 Pa, from the refractive-index formula NIST uses, and is given for 200–2000 nm only.")),
    item(tr("位置不是強度", "Position, not intensity"), tr("模型不計算躍遷機率、各能階的原子數與輻射強度，所以每條譜線的高度與粗細都相同。高處的線擠成一片，是線距小於畫面解析度，不是比較亮。", "Transition probabilities, level populations and radiated power are not calculated, so every line has the same height and width. Where lines merge into a band their spacing is below the screen’s resolution; they are not brighter there.")),
    item(tr("選擇定則", "Selection rule"), tr("實際的躍遷主要遵守角動量量子數 Δ{l} = ±1。任兩個 {n} 不同的能階之間，都至少有一組符合這個條件的狀態，所以每條譜線都存在；但各條的強度不同，這裡沒有表示。", "Real transitions mostly obey Δ{l} = ±1 for the angular-momentum quantum number. Between any two levels of different {n} at least one pair of states satisfies it, so every line shown exists; their different strengths are not represented.")),
    item(tr("未計入", "Left out"), tr("精細結構、蘭姆位移、超精細結構、譜線寬度，以及外加電場與磁場的影響。例如 Hα 仔細看是幾條相距約 0.01 nm 的細線，這裡只畫一條。氘的譜線位置也略有不同。", "Fine structure, the Lamb shift, hyperfine structure, line widths, and external electric and magnetic fields. Hα, for example, is really several lines about 0.01 nm apart; here it is one. The lines of deuterium also lie at slightly different places.")),
    item(tr("連續區", "Continuum"), tr("斜線區只表示系限以外能量連續。實際的連續光譜有自己的強度分布，會延伸到更高的能量；這裡沒有計算，也只畫出一小段。", "The hatching only shows that energies are continuous beyond the series limit. The real continuum has its own intensity distribution and extends to higher energies; that is not calculated, and only a small part is drawn.")),
    item(tr("高能階", "High levels"), tr(`最多逐條列出 {n} = ${MAX_UPPER}。真實氣體中，這麼高的能階常因碰撞與電場而無法分辨。`, `Lines are listed one by one up to {n} = ${MAX_UPPER}. In a real gas, levels this high often cannot be resolved because of collisions and electric fields.`)),
    item(tr("與觀測值比對", "Compared with observation"), tr("以 NIST 手冊列出的 16 條譜線比對：來曼系 5 條、巴耳末系 6 條、帕申系 5 條，相差都在百萬分之十二以內。布拉克系、蒲芬德系與更高的譜線沒有逐條比對。", "Checked against 16 lines listed in the NIST Handbook: 5 Lyman, 6 Balmer and 5 Paschen lines, all within 12 parts per million. The Brackett and Pfund series and higher lines were not compared one by one.")),
    item(tr("與原子軌域探索器的差別", "Difference from the orbital explorer"), tr("那裡把原子核當成無限重，{n} = 1 的能量是 −13.606 eV，與這裡相差約 0.05%。軌域頁看的是機率分布的形狀，這個差別在圖上看不出來；光譜的測量很精密，就必須計入。", "That page treats the nucleus as infinitely heavy, giving −13.606 eV for {n} = 1, about 0.05% away from here. It is about the shape of probability distributions, where the difference cannot be seen; spectral lines are measured precisely enough that it must be included.")),
    item(tr("顏色", "Colour"), tr("可見光（380–750 nm）的顏色是螢幕上的近似，深淺不代表強弱。灰白色的線是看不見的紫外線或紅外線。灰階模式不顯示顏色，改以文字標出色名。", "Colours of visible light (380–750 nm) are a screen approximation, and their depth does not mean strength. Pale grey lines are ultraviolet or infrared, which cannot be seen. Greyscale shows no colour and writes the colour names instead.")),
    item(tr("操作", "How to use"), tr("在光譜上點選或左右拖曳選譜線；在能階圖上點選或上下拖曳選能階，點左側「全部」換較低能階。Ctrl 或 ⌘ 加滾輪、雙指可縮放。鍵盤：方向鍵逐條移動，+、−、0 縮放與復位，Shift 加左右鍵平移。", "Click or drag along the spectrum to choose a line, or up and down the level diagram to choose a level; click the “All” column for another lower level. Zoom with Ctrl or ⌘ and the wheel, or with two fingers. Keyboard: arrow keys step through lines, +, − and 0 zoom and reset, Shift with left or right pans.")),
  ];
}

export const references = (tr: Tr) => [
  [tr("NIST Handbook of Basic Atomic Spectroscopic Data：氫的強譜線", "NIST Handbook of Basic Atomic Spectroscopic Data: strong lines of hydrogen"), "https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable2.htm"],
  [tr("NIST CODATA：里德伯常數", "NIST CODATA: Rydberg constant"), "https://physics.nist.gov/cgi-bin/cuu/Value?ryd"],
  [tr("NIST CODATA：電子與質子質量比", "NIST CODATA: electron-proton mass ratio"), "https://physics.nist.gov/cgi-bin/cuu/Value?mesmp"],
] as const;
