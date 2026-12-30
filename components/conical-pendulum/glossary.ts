import type { Glossary } from "@/components/periodic/explain";

export const GLOSSARY: Glossary = {
  "zh-TW": {
    angle: { name: "擺角", symbol: "θ", unit: "°", plain: "繩子和鉛直線的夾角。", note: "0° 是垂下；越接近 90°，需要的角速度與張力越大，但永遠到不了。" },
    length: { name: "繩長", symbol: "L", unit: "m", plain: "懸點到擺球的距離。", note: "理想細繩：不伸長、沒有質量。" },
    radius: { name: "軌道半徑", symbol: "R", unit: "m", plain: "擺球到轉軸的水平距離。", eq: "R = L sin θ" },
    depth: { name: "深度", symbol: "h", unit: "m", plain: "軌道所在水平面在懸點下方多遠。", eq: "h = L cos θ", note: "有圓錐運動時 ω²h = g。" },
    tension: { name: "張力", symbol: "F_T", unit: "N", plain: "繩子拉擺球的力，沿著繩子指向懸點。", eq: "F_T cos θ = mg", note: "鉛直分量抵消重力，所以張力比重力大。這裡用 F_T 表示張力，T 留給週期。" },
    weight: { name: "重力", symbol: "mg", unit: "N", plain: "地球對擺球的力，鉛直向下。", note: "g = 9.80665 m/s²。" },
    net: { name: "合力（向心力）", symbol: "F_net", unit: "N", plain: "張力和重力相加的結果，水平指向轉軸。", eq: "F_net = mg tan θ = mω²R", note: "它不是另一個力；「向心力」是它扮演的角色。" },
    omega: { name: "角速度", symbol: "ω", unit: "rad/s", plain: "每秒轉過的角度（弧度）。", note: "這裡是所選穩態運動的角速度，不是馬達轉速。" },
    critical: { name: "臨界角速度", unit: "rad/s", plain: "要讓繩子張開所必須超過的角速度。", eq: "√(g/L)", note: "不超過時沒有圓錐運動，擺球只能垂下。" },
    period: { name: "週期", symbol: "T", unit: "s", plain: "繞一圈需要的時間。", eq: "T = 2π√(L cos θ / g)", note: "與質量無關。" },
    speed: { name: "速率", symbol: "v", unit: "m/s", plain: "擺球沿軌道移動的快慢；速度方向沿切線。", eq: "v = ωR" },
    acceleration: { name: "向心加速度", symbol: "a", unit: "m/s²", plain: "速度方向改變造成的加速度，指向圓心。", eq: "a = ω²R = g tan θ" },
    mass: { name: "質量", symbol: "m", unit: "kg", plain: "擺球的質量。", note: "改質量只改變力的大小，不改變運動。" },
  },
  en: {
    angle: { name: "Cone angle", symbol: "θ", unit: "°", plain: "The angle between the string and the vertical.", note: "0° hangs; towards 90° the angular speed and tension grow without limit." },
    length: { name: "String length", symbol: "L", unit: "m", plain: "The distance from the support to the bob.", note: "An ideal string: it does not stretch and has no mass." },
    radius: { name: "Orbit radius", symbol: "R", unit: "m", plain: "Horizontal distance from the bob to the axis.", eq: "R = L sin θ" },
    depth: { name: "Depth", symbol: "h", unit: "m", plain: "How far the plane of the orbit lies below the support.", eq: "h = L cos θ", note: "On a cone, ω²h = g." },
    tension: { name: "Tension", symbol: "F_T", unit: "N", plain: "The pull of the string on the bob, along the string to the support.", eq: "F_T cos θ = mg", note: "Its vertical part balances the weight, so it exceeds the weight. F_T is tension; T is kept for the period." },
    weight: { name: "Weight", symbol: "mg", unit: "N", plain: "The Earth's pull on the bob, straight down.", note: "g = 9.80665 m/s²." },
    net: { name: "Resultant (centripetal) force", symbol: "F_net", unit: "N", plain: "Tension plus weight: horizontal, towards the axis.", eq: "F_net = mg tan θ = mω²R", note: "Not a further force: “centripetal” names the job it does." },
    omega: { name: "Angular speed", symbol: "ω", unit: "rad/s", plain: "The angle turned each second, in radians.", note: "Here it describes the chosen steady motion; no motor drives it." },
    critical: { name: "Critical angular speed", unit: "rad/s", plain: "The angular speed that must be exceeded for the string to open out.", eq: "√(g/L)", note: "Not above it there is no cone: the bob hangs." },
    period: { name: "Period", symbol: "T", unit: "s", plain: "The time for one turn.", eq: "T = 2π√(L cos θ / g)", note: "Whatever the mass." },
    speed: { name: "Speed", symbol: "v", unit: "m/s", plain: "How fast the bob moves along its circle; the velocity is tangential.", eq: "v = ωR" },
    acceleration: { name: "Centripetal acceleration", symbol: "a", unit: "m/s²", plain: "The acceleration of a turning velocity, towards the centre.", eq: "a = ω²R = g tan θ" },
    mass: { name: "Mass", symbol: "m", unit: "kg", plain: "The mass of the bob.", note: "It changes the forces only, never the motion." },
  },
};
