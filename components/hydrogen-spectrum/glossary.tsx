import type { Entry, Glossary } from "@/components/periodic/explain";
import { rich } from "./math";

type Pair = { zh: Entry; en: Entry };

/** Each entry answers one question and heads off one common misreading. */
const ENTRIES = {
  spectrum: {
    zh: {
      name: "譜線", plain: "電子在兩個能階之間躍遷時，氫原子只能放出或吸收特定波長的光。把這些波長標在軸上，每一個就是一條譜線。",
      note: "一個原子一次只放出一個光子；我們看到的整組譜線來自大量原子。放射光譜是暗背景上的亮線，吸收光譜是連續光中缺少的暗線；同一個躍遷，兩者的位置相同。",
    },
    en: {
      name: "Spectral line", plain: "When its electron moves between two levels, a hydrogen atom can emit or absorb only certain wavelengths. Mark them on an axis and each one is a spectral line.",
      note: "One atom emits one photon at a time; the whole set of lines comes from a great many atoms. An emission spectrum is bright lines on a dark background, an absorption spectrum is dark gaps in continuous light. For the same transition both sit at the same place.",
    },
  },
  level: {
    zh: {
      name: "能階", symbol: rich("{E}_{n}"), unit: "eV", plain: rich("電子被束縛時，原子只能有某些能量，用主量子數 {n} = 1、2、3… 編號。"),
      eq: rich("{E}_{n} = −13.598 eV / {n}²"), note: "能量以電子剛好脫離原子時為 0，所以束縛的能階都是負的。橫線的高低代表能量，不是電子離原子核的距離。",
    },
    en: {
      name: "Energy level", symbol: rich("{E}_{n}"), unit: "eV", plain: rich("While the electron is bound, the atom can have only certain energies, numbered by the principal quantum number {n} = 1, 2, 3, …"),
      eq: rich("{E}_{n} = −13.598 eV / {n}²"), note: "Zero is the energy at which the electron is just free, so bound levels are negative. The height of a line shows energy, not how far the electron is from the nucleus.",
    },
  },
  series: {
    zh: { name: "譜系", plain: rich("較低能階相同的所有譜線合稱一個譜系。例如較低能階是 {n} = 2 的，稱為巴耳末系。"), note: "分類看的是較低的那個能階，不是顏色。巴耳末系也有落在紫外線的譜線。" },
    en: { name: "Series", plain: rich("All lines that share the same lower level form a series. Those with lower level {n} = 2, for example, are the Balmer series."), note: "What counts is the lower level, not the colour: the Balmer series has ultraviolet lines too." },
  },
  limit: {
    zh: {
      name: "系限", plain: rich("上能階的 {n} 越大，能階越靠近 0，譜線也越擠，最後趨近同一個波長，這就是系限。"),
      note: "譜線有無限多條，但都不會超過系限。系限對應的光子能量，等於從這個較低能階把電子移出原子所需的最小能量。",
    },
    en: {
      name: "Series limit", plain: rich("The larger the upper level’s {n}, the closer the level is to 0 and the closer the lines crowd together, approaching one wavelength: the series limit."),
      note: "There are infinitely many lines, yet none passes the limit. The photon energy at the limit is the least energy that removes the electron from this lower level.",
    },
  },
  ionised: {
    zh: {
      name: "游離與連續區", plain: "電子脫離原子後，能量可以是 0 以上的任意值，不再分成一階一階，所以系限以外的光譜是連續的，沒有一條條的線。",
      note: "圖中的斜線區只標示連續區在哪一側，沒有計算它有多亮，也沒有畫出完整範圍。",
    },
    en: {
      name: "Ionisation and the continuum", plain: "Once the electron is free its energy can be any value above 0, with no steps, so beyond the limit the spectrum is continuous instead of made of lines.",
      note: "The hatching only shows on which side the continuum lies. Its brightness is not calculated and only part of its extent is drawn.",
    },
  },
  emission: {
    zh: { name: "放射", plain: "電子由較高能階降到較低能階，減少的能量由一個光子帶走。", note: rich("不一定要一次降到 {n} = 1。電子可以分幾次往下降，每一次放出一個光子。") },
    en: { name: "Emission", plain: "The electron drops from a higher to a lower level and one photon carries the lost energy away.", note: rich("It need not drop to {n} = 1 at once. The electron can come down in several steps, with one photon for each.") },
  },
  absorption: {
    zh: {
      name: "吸收", plain: "原子吸收一個光子，電子升到較高能階。光子能量必須等於兩個能階的能量差，太少或太多都不行。",
      note: rich("例外是能量大到足以讓電子脫離原子的光子。另外，原子要先處在較低的那個能階：室溫下的氫原子幾乎都在 {n} = 1，所以通常只看到來曼系的吸收；太陽等恆星的大氣夠熱，才看得到巴耳末系的吸收線。"),
    },
    en: {
      name: "Absorption", plain: "The atom takes in one photon and the electron rises to a higher level. The photon energy must equal the difference between the two levels; too little or too much will not do.",
      note: rich("The exception is a photon with enough energy to free the electron. The atom must also start in the lower level: at room temperature nearly all hydrogen atoms are in {n} = 1, so usually only Lyman absorption is seen. Balmer absorption lines appear in the hotter atmospheres of the Sun and other stars."),
    },
  },
  photon: {
    zh: { name: "光子能量", symbol: rich("{E}"), unit: "eV", plain: "一個光子的能量，等於兩個能階的能量差。1 eV 約為 1.602 × 10⁻¹⁹ J。", eq: rich("{E} = {h}{f} = {h}{c} / {λ}"), note: "光子能量大，不代表光比較亮。亮度還要看每秒有多少個光子。" },
    en: { name: "Photon energy", symbol: rich("{E}"), unit: "eV", plain: "The energy of one photon equals the difference between the two levels. 1 eV is about 1.602 × 10⁻¹⁹ J.", eq: rich("{E} = {h}{f} = {h}{c} / {λ}"), note: "More energy per photon does not mean brighter light. Brightness also depends on how many photons arrive each second." },
  },
  frequency: {
    zh: { name: "頻率", symbol: rich("{f}"), unit: "THz", plain: "光波每秒振盪的次數。光子能量越大，頻率越高。1 THz 是每秒 10¹² 次。", eq: rich("{f} = {E} / {h}"), note: "這是光的頻率，不是電子繞原子核的頻率。" },
    en: { name: "Frequency", symbol: rich("{f}"), unit: "THz", plain: "How many times the light wave oscillates each second. The larger the photon energy, the higher the frequency. 1 THz is 10¹² per second.", eq: rich("{f} = {E} / {h}"), note: "This is the frequency of the light, not of an electron circling the nucleus." },
  },
  wavelength: {
    zh: { name: "真空波長", symbol: rich("{λ}"), unit: "nm", plain: "光在真空中的波長。光子能量越大，波長越短。", eq: rich("{λ} = {c} / {f} = {h}{c} / {E}"), note: "波長和能量成反比，所以同樣的能量差，在長波長處會拉得比較開。切換橫軸時，左邊都是能量較高的一側：波長向右增加，光子能量向左增加。" },
    en: { name: "Vacuum wavelength", symbol: rich("{λ}"), unit: "nm", plain: "The wavelength of the light in vacuum. The larger the photon energy, the shorter the wavelength.", eq: rich("{λ} = {c} / {f} = {h}{c} / {E}"), note: "Wavelength and energy are inversely related, so equal energy steps spread out more at long wavelengths. On both axes the high-energy side is on the left: wavelength increases to the right, photon energy to the left." },
  },
  air: {
    zh: { name: "空氣中的波長", unit: "nm", plain: "光在空氣中稍慢，波長比真空中短約 0.03%，頻率不變。課本與光譜表的可見光波長多半用這個值。", note: "所以 Hα 在真空中是 656.47 nm，課本常寫 656.3 nm。兩個都對，只是介質不同。" },
    en: { name: "Wavelength in air", unit: "nm", plain: "Light is slightly slower in air, so its wavelength is about 0.03% shorter than in vacuum while its frequency stays the same. Textbooks and tables mostly give this value for visible light.", note: "That is why Hα is 656.47 nm in vacuum but often printed as 656.3 nm. Both are right, for different media." },
  },
  reducedMass: {
    zh: {
      name: "約化質量", symbol: rich("{μ}"), plain: rich("原子核並非固定不動，也有動能。把電子質量 {m}_[e] 換成約化質量 {μ}，就能計入這點；能階比原子核無限重時高約 0.05%。"),
      eq: rich("{μ} = {m}_[e]{m}_[p] / ({m}_[e] + {m}_[p])"), note: "差別很小，但比光譜測量的誤差大得多，不計入就對不上觀測值。",
    },
    en: {
      name: "Reduced mass", symbol: rich("{μ}"), plain: rich("The nucleus is not fixed; it has kinetic energy too. Replacing the electron mass {m}_[e] by the reduced mass {μ} accounts for this, and puts the levels about 0.05% higher than for an infinitely heavy nucleus."),
      eq: rich("{μ} = {m}_[e]{m}_[p] / ({m}_[e] + {m}_[p])"), note: "The difference is small, but far larger than the error of spectral measurements: without it the lines do not match observation.",
    },
  },
  intensity: {
    zh: { name: "為什麼不畫強度", plain: "譜線有多亮，取決於各能階有多少原子，以及每種躍遷發生的機率。這個模型沒有計算這些，所以每條線都畫得一樣。", note: "實際的氫燈光譜，各條線的亮度明顯不同。" },
    en: { name: "Why no intensity is shown", plain: "How bright a line is depends on how many atoms are in each level and how likely each transition is. This model calculates neither, so every line is drawn the same.", note: "In the spectrum of a real hydrogen lamp the lines differ clearly in brightness." },
  },
} satisfies Record<string, Pair>;

const pick = (language: keyof Pair) => Object.fromEntries(Object.entries(ENTRIES).map(([key, entry]) => [key, entry[language]]));
export const GLOSSARY: Glossary = { "zh-TW": pick("zh"), en: pick("en") };
