"use client";
import { useEffect } from "react";
import { initDayClock } from "@/lib/dayclock-client";

export default function DayClock({ who }) {
  useEffect(() => initDayClock(), []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/login";
  }

  return (
    <>
      <div className="wrap">
        <div className="top">
          <div>
            <h1>Day Clock</h1>
            <div className="sub" id="today"></div>
          </div>
          <div className="who">
            <div className="sync" id="sync">Loading…</div>
            <span className="sync">{who}</span>
            <button className="link" onClick={logout}>Log out</button>
          </div>
        </div>

        <div className="grid1">
          <section className="now" id="now"></section>
          <section>
            <div className="padhead">
              <h2 style={{ margin: 0 }}>Punch in to</h2>
              <button className="link" id="manage">Edit activities</button>
            </div>
            <div className="pad" id="pad"></div>
          </section>
        </div>

        <section className="card">
          <div className="dayhead">
            <div className="dayleft">
              <h2 style={{ margin: 0 }} id="dayTitle">Today</h2>
              <div className="seg2" role="tablist" aria-label="View">
                <button role="tab" id="mDay" aria-selected="true">Today</button>
                <button role="tab" id="mWeek" aria-selected="false">7-day average</button>
              </div>
            </div>
            <div className="nav">
              <button className="btn" id="pdf" hidden>Export PDF</button>
              <button className="btn" id="prev" aria-label="Previous day">‹</button>
              <button className="btn" id="tod">Today</button>
              <button className="btn" id="next" aria-label="Next day">›</button>
            </div>
          </div>
          <div id="pDay">
            <div className="strip" id="strip"></div>
            <div className="ticks" id="ticks"></div>
            <div className="sum" id="sum"></div>
            <div className="grid2">
              <section><h2>Where the time went</h2><div id="bars"></div></section>
              <section><h2>Time card</h2><ul className="log" id="log"></ul></section>
            </div>
          </div>
          <div id="pWeek" hidden>
            <div className="grid2" style={{ marginTop: 8 }}>
              <section><h2 id="wkTitle">Last 7 days</h2><div id="week"></div></section>
              <section>
                <h2>Daily average</h2>
                <div className="sum" id="avgSum" style={{ margin: "0 0 12px" }}></div>
                <div id="avg"></div>
              </section>
            </div>
          </div>
        </section>

        <div className="foot">
          <span id="where"></span> <button className="link" id="exp" hidden>Download all as CSV</button>
        </div>
      </div>
      <div id="ovl"></div>
    </>
  );
}
