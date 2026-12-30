import type { Glossary } from "@/components/periodic/explain";

const entries: Glossary["zh-TW"] = {
  spectrum: {
    name: "譜線", plain: "氫原子只能放出或吸收某些特定波長的光。把這些波長標在軸上，每一個就是一條譜線。",
    note: "放射光譜是暗背景上的亮線；吸收光譜是連續光中缺少的暗線。同一個躍遷，兩者位置相同。",
  },
  level: {
    name: "能階", symbol: "Eₙ", unit: "eV", plain: "束縛在原子裡的電子只能有某些能量，用主量子數 n = 1、2、3… 編號。",
    eq: "Eₙ = −13.598 eV / n²", note: "能量是負的，表示要給它能量才能脫離原子。圖中的高低按能量等比例畫出。",
  },
  series: {
    name: "譜系", plain: "較低能階相同的所有譜線合稱一個譜系，例如較低能階是 n = 2 的稱為巴耳末系。",
  },
  limit: {
    name: "系限", plain: "上能階 n 越大，能階越靠近 0，譜線也越擠，最後趨近同一個波長，這就是系限。",
    note: "系限對應的光子能量，等於從這個較低能階把電子移出原子所需的最小能量。",
  },
  ionised: {
    name: "游離與連續區", plain: "能量高於 0 的電子不再受原子束縛，能量可以是任意值，所以系限以外不是一條條的線，而是連續的。",
  },
  emission: {
    name: "放射", plain: "電子由較高能階降到較低能階，減少的能量由一個光子帶走。",
  },
  absorption: {
    name: "吸收", plain: "原子吸收一個光子，電子升到較高能階。光子能量必須等於兩個能階的能量差。",
    note: "原子要先處在較低的那個能階。室溫下的氫原子幾乎都在 n = 1，所以通常只看到來曼系的吸收。",
  },
  photon: {
    name: "光子能量", symbol: "E", unit: "eV", plain: "一個光子帶走或帶來的能量，等於兩個能階的能量差。1 eV 約為 1.602 × 10⁻¹⁹ J。",
    eq: "E = hf = hc / λ",
  },
  frequency: {
    name: "頻率", symbol: "f", unit: "THz", plain: "光每秒振動的次數。光子能量越大，頻率越高。1 THz 是每秒 10¹² 次。",
    eq: "f = E / h",
  },
  wavelength: {
    name: "真空波長", symbol: "λ", unit: "nm", plain: "光在真空中的波長。光子能量越大，波長越短。",
    eq: "λ = c / f = hc / E", note: "因為成反比，同樣的能量差在長波長處會拉得比較開。切換橫軸就能比較。",
  },
  air: {
    name: "空氣中的波長", unit: "nm", plain: "光在空氣中稍慢，波長比真空中短約 0.03%，頻率不變。課本與光譜表的可見光波長多半用這個值。",
    note: "所以 Hα 在真空中是 656.47 nm，課本常寫 656.3 nm。",
  },
  reducedMass: {
    name: "約化質量", symbol: "μ", plain: "原子核並非固定不動，電子和質子會繞共同的質心運動。計入這點後，能階比原子核無限重時高約 0.05%。",
    eq: "μ = mₑmₚ / (mₑ + mₚ)",
  },
  intensity: {
    name: "為什麼不畫強度", plain: "譜線有多亮，取決於各能階有多少原子，以及每種躍遷發生的機率。這個模型沒有計算這些，所以每條線畫得一樣。",
  },
};

/** The page is in Chinese only for now; both locales point at the same text so nothing can come out empty. */
export const GLOSSARY: Glossary = { "zh-TW": entries, en: entries };
