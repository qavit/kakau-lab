import type { Metadata } from "next";
import Link from "next/link";
import "../../lab-c2.css";
import "./explore.css";

export const metadata: Metadata = { title: "等速圓周運動：探索原型｜Kakau Lab", robots: { index: false, follow: false } };

const cards = [
  { href: "/circular-motion/explore/race", title: "A　兩個一起跑", body: "兩顆球、兩個圓。發現來自比較：同樣轉速或同樣速率時，誰走得遠、誰先轉完、誰的加速度大。", first: "按一下「跑得一樣快」，或抓住乙的虛線圓拉大。" },
  { href: "/circular-motion/explore/lens", title: "B　一顆球，五種看法", body: "一顆球，選一個想看的量。畫面與數字只呈現那個量和它的關係式；速度變化量放在最後一個看法。", first: "抓住小球繞半圈，看弧長怎麼變成「幾個半徑」。" },
  { href: "/circular-motion", title: "對照　現行工作區（A＋C）", body: "位置與速度兩個空間、Δv、推導。兩個候選都把它當成進階入口，不是第一個畫面。", first: "只作比較用。" },
];

export default function ExploreIndex() {
  return (
    <main className="lab-shell lab-c2 ex" lang="zh-Hant">
      <header className="ex-head"><h1>等速圓周運動：兩個探索方向</h1></header>
      <p className="ex-lead">低保真原型，尚未驗收。不必答題，直接動手；每個約玩 5 分鐘，再決定往哪個方向做。</p>
      <div className="ex-cards">
        {cards.map((c) => (
          <section key={c.href} className="ex-card">
            <h2>{c.title}</h2>
            <p>{c.body}</p>
            <p className="ex-muted">第一步：{c.first}</p>
            <Link className="ex-btn" href={c.href}>打開</Link>
          </section>
        ))}
      </div>
    </main>
  );
}
