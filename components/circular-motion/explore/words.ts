/**
 * The prototype's wording in two registers. `term` uses the formal physics vocabulary and is the default; `plain`
 * says the same things in everyday language. Symbols, units and numbers are identical in both.
 */
export type Register = "term" | "plain";

const term = {
  title: "等速圓周運動", body: "質點", lead: "拖曳質點改變角位置，快速撥動改變角速度；拖曳圓周改變半徑。",
  modes: { free: "自由探索", single: "單一變因" },
  lenses: { angle: "角位移與弧長", lap: "週期與頻率", v: "角速度與切線速率", a: "向心加速度", dv: "速度變化量" },
  locks: { free: "各自獨立", omega: "等角速度", speed: "等速率" },
  add: "加入第二質點", remove: "移除第二質點", reset: "重設起點",
  R: "半徑", theta: "角位移", s: "弧長", path: "路程", omega: "角速度", v: "切線速率", a: "向心加速度", T: "週期", f: "頻率", rpm: "轉速", turns: "週數", lapTimer: "量得週期",
  dv: "|Δv|", abar: "平均 |Δv/Δt|", ainst: "瞬時 a",
  ratio: "乙／甲", keepOmega: "改半徑時：角速度固定", keepSpeed: "速率固定", omegaControl: "角速度（正為逆時針）",
  h: { angle: "弧長 s = R θ", lap: "週期與頻率", v: "角速度與切線速率", a: "向心加速度", dv: "速度變化量與平均加速度" },
  ruler: "以半徑為單位量弧長，量得的數值就是以弧度（rad）表示的角。",
  tangent: "速度沿圓周切線方向；量值為切線速率，方向持續改變。",
  inward: "加速度指向圓心。速率不變，但速度方向改變，所以加速度不為零。",
  roles: { set: "操縱變因", held: "控制變因", follow: "應變變因" },
};

const plain: typeof term = {
  title: "繞圈圈", body: "球", lead: "抓住小球拖一拖、甩一下；拖虛線圓改大小。",
  modes: { free: "隨意玩", single: "一次改一個" },
  lenses: { angle: "轉到哪", lap: "一圈多久", v: "多快", a: "往哪加速", dv: "速度怎麼變" },
  locks: { free: "各跑各的", omega: "轉得一樣快", speed: "跑得一樣快" },
  add: "再放一顆球", remove: "收起第二顆", reset: "重新起跑",
  R: "離中心多遠", theta: "轉了多少角", s: "走了多長的弧", path: "一共走了", omega: "轉得多快", v: "跑得多快", a: "轉彎有多急", T: "一圈幾秒", f: "一秒幾圈", rpm: "一分鐘幾圈", turns: "轉了幾圈", lapTimer: "碼表一圈",
  dv: "速度差了多少 |Δv|", abar: "平均每秒差多少", ainst: "這一瞬間 a",
  ratio: "乙是甲的", keepOmega: "改半徑時：轉得一樣快", keepSpeed: "跑得一樣快", omegaControl: "轉得多快（正為逆時針）",
  h: { angle: "弧長 = 半徑 × 角度", lap: "繞一圈多久", v: "多快、往哪走", a: "方向一直變，所以有加速度", dv: "把前後兩個速度放在一起" },
  ruler: "把圓弧拉直，用半徑當尺量。量出「幾個半徑」，就是弧度。",
  tangent: "箭頭永遠貼著圓走。長度是跑多快，方向一直在換。",
  inward: "箭頭永遠指向圓心。跑得沒有變快，但一直在轉彎。",
  roles: { set: "你改的", held: "固定住的", follow: "跟著變的" },
};

export const WORDS = { term, plain };
export type Words = typeof term;
