/**
 * Kakau Lab model registry.
 *
 * Pure, machine-readable metadata for every lab in the Kakau Lab catalog. This module must
 * never import React, Three.js, lucide-react, or any other presentation-layer package — the
 * catalog component maps `presentation.icon` string keys to actual icon components, and other
 * presentation concerns (card art, preview images) are resolved the same way. Keeping this file
 * free of components means the manifest data can be tested, diffed, and reused without pulling
 * in a rendering runtime.
 *
 * Stage 0 populates only what the current catalog already shows. `assumptions`, `approximations`,
 * `validity`, and `verification` are reserved on `LabManifest` for a future pedagogical-quality
 * pass (see docs/architecture.md), not filled in here.
 */

export type LabSubject =
  | "physics"
  | "earth-science"
  | "astronomy"
  | "math"
  | "chemistry";

/**
 * @deprecated Transitional. Product state is `LabMaturity` × `LabVisibility`; catalog, sitemap
 * and robots logic must not read `status`. Kept only until remaining consumers are migrated.
 */
export type LabStatus = "published" | "experimental" | "paused";

/** How far a lab has matured as a product. Independent of who can see it. */
export type LabMaturity = "prototype" | "beta" | "stable";

/** Who can find a lab: `public` is indexable, `unlisted` is direct-URL only, `private` is not served. */
export type LabVisibility = "public" | "unlisted" | "private";

/** Which first-party Kakau app hosts the implementation. */
export type LabApp = "kakau-lab" | "kakau-web";

/**
 * Discriminated on `app` so a manifest that pairs the wrong field with an app (a `kakau-lab`
 * entry with no `route`, a `kakau-web` entry with a `route` instead of a `url`) fails to compile
 * rather than silently reaching the catalog's fallback href.
 */
export type LabImplementation =
  | {
      app: "kakau-lab";
      /** Local route within this app. */
      route: string;
      url?: never;
    }
  | {
      app: "kakau-web";
      /** Absolute URL to the hosting Kakau property. */
      url: string;
      route?: never;
    };

export interface LabPresentation {
  tone?: string;
  previewImage?: string;
  cardArt?: string;
  icon?: string;
}

/**
 * Future pedagogical-quality contract. Reserved for Stage 0.1+: every field is optional so
 * existing manifests remain valid, but the shape is fixed now so later work has one place to
 * fill in rather than inventing per-model conventions.
 */
export interface LabScientificQuality {
  assumptions?: readonly string[];
  approximations?: readonly string[];
  validity?: readonly string[];
  verification?: readonly string[];
}

export interface LabManifest {
  id: string;
  /**
   * Catalogue number, which follows the order the models were built, not the order shown.
   * Absent for labs that have never been catalogued (e.g. the unlisted FBD prototype).
   */
  number?: string;
  title: string;
  subject: LabSubject;
  description: string;
  topics: readonly string[];
  concepts?: readonly string[];
  representations?: readonly string[];
  level: readonly string[];
  implementation: LabImplementation;
  /** @deprecated Transitional; use `maturity` and `visibility`. */
  status: LabStatus;
  maturity: LabMaturity;
  visibility: LabVisibility;
  presentation?: LabPresentation;
  scientificQuality?: LabScientificQuality;
}

export const labRegistry: readonly LabManifest[] = [
  {
    id: "solar-sphere",
    number: "01",
    title: "太陽、天球與竿影",
    subject: "astronomy",
    description: "同步觀看地心天球與觀察者天空，連結季節、日行跡與竿影。",
    topics: ["天球座標", "四季", "日行跡"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/solar" },
    status: "published",
    maturity: "beta",
    visibility: "public",
    presentation: { tone: "solar", previewImage: "/solar-sphere-preview.png", icon: "orbit" },
  },
  {
    id: "magnetic-field-superposition",
    number: "02",
    title: "多導線磁場疊加",
    subject: "physics",
    description: "從空間視角與俯視圖同步理解安培定律與磁場向量疊加。",
    topics: ["安培定律", "向量疊加", "右手定則"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/magnetism" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "magnetism", cardArt: "magnet", icon: "magnet" },
  },
  {
    id: "planetary-wind-systems",
    number: "03",
    title: "全球行星風系",
    subject: "earth-science",
    description: "用風帶、氣壓帶與粒子流，理解三圈環流與科氏偏轉。",
    topics: ["三圈環流", "ITCZ", "風場粒子"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/atmosphere" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "atmosphere", previewImage: "/atmosphere-preview.png", icon: "wind" },
  },
  {
    id: "valley-bedding",
    number: "04",
    title: "岩層位態 × 河谷地形",
    subject: "earth-science",
    description: "將地質圖與立體塊體同步，練習走向、傾向與 V 字法則。",
    topics: ["地質圖", "V 字法則", "岩層位態"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/geology" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "geology", previewImage: "/geology-preview.png", icon: "mountain" },
  },
  {
    id: "standard-atmosphere-profile",
    number: "05",
    title: "大氣垂直結構",
    subject: "earth-science",
    description: "依美國標準大氣 1976 模式，繪製溫度、氣壓、密度隨高度變化的剖面。",
    topics: ["標準大氣", "氣壓遞減", "大氣分層"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/atmosphere-profile" },
    status: "published",
    maturity: "beta",
    visibility: "public",
    presentation: { tone: "atmosphere", cardArt: "layers", icon: "layers" },
  },
  {
    id: "coriolis-effect",
    number: "06",
    title: "科氏力效應",
    subject: "physics",
    description: "同步顯示慣性系直線與旋轉系彎曲路徑，理解科氏偏轉如何隨緯度與轉速改變。",
    topics: ["旋轉參考系", "科氏參數", "傅科擺"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/coriolis" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "coriolis", cardArt: "coriolis", icon: "rotate-cw" },
  },
  {
    id: "projectile-motion",
    number: "07",
    title: "拋體運動",
    subject: "physics",
    description: "把拋物線拆成水平等速與垂直等加速，並比較互補角、安全拋物線與空氣阻力。",
    topics: ["水平垂直獨立", "安全拋物線", "曲率與加速度分量"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/projectile" },
    status: "published",
    maturity: "stable",
    visibility: "public",
    presentation: { tone: "projectile", cardArt: "projectile", icon: "target" },
  },
  {
    id: "two-source-interference",
    number: "08",
    title: "雙點波源干涉",
    subject: "physics",
    description: "同調雙波源的疊加場，如何由波程差決定相長與相消干涉的雙曲線圖樣。",
    topics: ["波動", "干涉", "波程差", "雙曲線"],
    concepts: [
      "coherent-sources",
      "path-difference",
      "phase-difference",
      "constructive-interference",
      "destructive-interference",
    ],
    representations: [
      "field",
      "wavefront",
      "path-difference-geometry",
      "point-measurement",
      "time-evolution",
    ],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/interference" },
    status: "published",
    maturity: "beta",
    visibility: "public",
    presentation: { tone: "interference", icon: "waves" },
  },
  {
    id: "electrostatics",
    number: "09",
    title: "靜電學",
    subject: "physics",
    description: "從點電荷與電場開始，探索看不見的電作用。",
    topics: ["庫侖定律", "向量疊加", "電場"],
    concepts: ["electric-field", "vector-superposition", "source-core"],
    representations: ["vector-field", "spatial-probe", "per-source-contributions"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/electrostatics" },
    status: "published",
    maturity: "stable",
    visibility: "public",
    presentation: { tone: "electrostatic", icon: "zap" },
  },
  {
    id: "hydrogen-atom",
    number: "10",
    title: "氫原子能階與光譜",
    subject: "physics",
    description: "同步觀看玻耳軌道、能階圖與譜線，理解電子躍遷如何放出或吸收特定波長的光。",
    topics: ["玻耳模型", "能階躍遷", "氫原子光譜"],
    concepts: ["quantized-energy", "photon-emission-absorption", "spectral-series", "rydberg-formula"],
    representations: ["orbit-diagram", "energy-level-diagram", "line-spectrum"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/hydrogen" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "hydrogen", icon: "atom" },
  },
  {
    id: "doppler-effect",
    number: "11",
    title: "聲音的都普勒效應",
    subject: "physics",
    description: "把同一列波前的空間間距和接收間隔放在一起看，比較波源移動與觀察者移動為什麼得到不同的頻移。",
    topics: ["都普勒效應", "波前", "波速、波長與頻率"],
    concepts: ["wavefront-spacing", "reception-interval", "source-vs-observer-motion"],
    representations: ["wavefront-diagram", "emission-reception-time-band"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/doppler" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "doppler", icon: "waves" },
  },
  {
    id: "uniform-circular-motion",
    number: "12",
    title: "等速圓周運動",
    subject: "physics",
    description: "速率不變卻有加速度：把位置、速度、加速度向量與兩個時刻的速度差放在一起看。",
    topics: ["圓周運動", "向心加速度", "速度向量差"],
    concepts: ["velocity-vector-change", "centripetal-acceleration", "finite-difference-limit"],
    representations: ["vector-diagram", "velocity-difference-diagram"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/circular-motion" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "circular-motion", icon: "orbit" },
  },
  {
    id: "spring-oscillator",
    number: "13",
    title: "水平彈簧振子",
    subject: "physics",
    description: "拉一拉、甩一下彈簧上的滑塊，看它自己畫出位移紀錄。",
    topics: ["簡諧運動", "週期", "振幅"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/spring-oscillator" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "spring", icon: "waves" },
  },
  {
    id: "rotating-disk",
    number: "14",
    title: "旋轉圓盤",
    subject: "physics",
    description: "撥動轉盤、擺上圓片，看靜摩擦力什麼時候留不住它們。",
    topics: ["圓周運動", "靜摩擦", "向心力"],
    concepts: ["required-vs-maximum-friction", "constraint-failure"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/rotating-disk" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "rotating-disk", icon: "orbit" },
  },
  {
    id: "conical-pendulum",
    number: "15",
    title: "圓錐擺",
    subject: "physics",
    description: "把擺球拉開一個角度，看繩子、半徑和轉一圈的時間怎麼一起改變。",
    topics: ["圓周運動", "向心力", "力的分解"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/conical-pendulum" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "spring", icon: "waves" },
  },
  {
    id: "banked-turn",
    number: "16",
    title: "傾斜彎道",
    subject: "physics",
    description: "改變彎道的半徑、傾角與車速，看正向力與摩擦力怎麼合起來讓車轉彎。",
    topics: ["圓周運動", "斜面", "靜摩擦"],
    concepts: ["friction-direction", "feasible-speed-range", "component-choice"],
    representations: ["3d-road", "cross-section-force-diagram", "speed-interval", "force-speed-graph"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/banked-turn" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "circular-motion", icon: "orbit" },
  },
  {
    id: "atomic-orbitals",
    number: "17",
    title: "原子軌域",
    subject: "chemistry",
    description: "一次一次量電子的位置，看氫原子 1s 到 3d 軌域的形狀與節面怎麼浮現。",
    topics: ["原子軌域", "機率密度", "徑向機率分布"],
    concepts: ["probability-density", "radial-distribution", "wavefunction-sign", "nodal-surface"],
    representations: ["3d-point-cloud", "isosurface", "cross-section", "radial-distribution-plot"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/chemistry/orbitals" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "hydrogen", icon: "atom" },
  },
  {
    id: "hydrogen-spectrum",
    number: "18",
    title: "氫原子光譜探索器",
    subject: "chemistry",
    description: "選一條譜線看它的躍遷，或選一個能階看它的譜線，再放大觀察譜線向系限聚集。",
    topics: ["原子光譜", "能階躍遷", "里德伯公式"],
    concepts: ["photon-emission-absorption", "spectral-series", "series-limit", "rydberg-formula"],
    representations: ["line-spectrum", "energy-level-diagram", "transition-readout"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/chemistry/hydrogen-spectrum" },
    status: "published",
    maturity: "prototype",
    visibility: "unlisted",
    presentation: { tone: "hydrogen", icon: "atom" },
  },
  {
    id: "fbd",
    title: "自由體圖",
    subject: "physics",
    description: "從木塊、桌面與手的交互作用建立自由體圖，提交、比較並修正你的模型。",
    topics: ["自由體圖", "交互作用", "牛頓第三定律"],
    level: ["high-school"],
    implementation: { app: "kakau-lab", route: "/fbd" },
    // Legacy field only; "paused" keeps FBD out of the legacy owner-preview list (which keys off "experimental").
    status: "paused",
    maturity: "prototype",
    visibility: "unlisted",
  },
];

/** Labs shown in the production homepage catalog, in registry (product) order. */
export function catalogLabs(registry: readonly LabManifest[] = labRegistry): readonly LabManifest[] {
  return registry.filter((lab) => lab.visibility === "public" && lab.maturity !== "prototype");
}

/** Labs that must be reachable by direct URL but never listed, sitemapped, or indexed. */
export function unlistedLabs(registry: readonly LabManifest[] = labRegistry): readonly LabManifest[] {
  return registry.filter((lab) => lab.visibility === "unlisted");
}

/** @deprecated Reads legacy `status`. Owner-preview only; nothing is currently `experimental` (FBD is `paused`). */
export function experimentalLabs(registry: readonly LabManifest[] = labRegistry): readonly LabManifest[] {
  return registry.filter((lab) => lab.status === "experimental");
}
