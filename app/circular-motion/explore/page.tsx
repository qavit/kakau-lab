import type { Metadata } from "next";
import Link from "next/link";
import "../../lab-c2.css";
import "./explore.css";

export const metadata: Metadata = { title: "等速圓周運動：探索原型｜Kakau Lab", robots: { index: false, follow: false } };

const cards = [
  { href: "/circular-motion/explore/lens", title: "B　五種看法（主線）", body: "一顆球，選一個想看的量；隨時可以再放一顆球比較。速度變化量放在最後一個看法。", first: "抓住小球繞半圈，看弧長怎麼變成「幾個半徑」；再按「再放一顆球」。" },
  { href: "/circular-motion/explore/race", title: "對照　A 兩個一起跑", body: "一開始就是兩顆球與比值表。保留作對照。", first: "按一下「跑得一樣快」。" },
  { href: "/circular-motion", title: "對照　現行工作區（A＋C）", body: "位置與速度兩個空間、Δv、推導。在主線裡是進階入口。", first: "只作比較用。" },
];

export default function ExploreIndex() {
  return (
    <main className="lab-shell lab-c2 ex" lang="zh-Hant">
      <header className="ex-head"><h1>等速圓周運動：探索原型</h1></header>
      <p className="ex-lead">低保真原型，尚未驗收。不必答題，直接動手。</p>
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
