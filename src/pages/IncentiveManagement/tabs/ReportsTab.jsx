// tabs/ReportsTab.jsx — NEW (Incentive Management) · prototype renderReports / downloadReport
// 27 registers (21 prototype + state-wise, area-wise, sales, collection, approval, crop-season),
// generated live by the server for the user's scope. Formats: CSV, Excel (.xls), Print view, and an
// on-screen preview.
import React, { useState } from "react";
import { FiDownload, FiEye } from "react-icons/fi";
import { Banner, Loaded, MonthToolbar, TableShell, incMgmt, saveBlob, useInc, useLoad } from "../shared";

const ReportsTab = () => {
  const { month, setMonth, toast, toastErr } = useInc();
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(null);
  const state = useLoad(() => incMgmt.reports(), []);
  const download = async (r, format) => {
    setBusy(`${r.key}:${format}`);
    try {
      const blob = await incMgmt.reportFile(r.key, format, { month });
      saveBlob(blob, `${r.key}-${month}.${format === "xls" ? "xls" : format === "csv" ? "csv" : "html"}`, format === "print");
      if (format !== "print") toast(`${r.title} downloaded`);
    } catch (e) { toastErr(e); }
    setBusy(null);
  };
  const view = async (r) => {
    setBusy(`${r.key}:view`);
    try { setPreview(await incMgmt.report(r.key, { month })); } catch (e) { toastErr(e); }
    setBusy(null);
  };
  return (
    <>
      <MonthToolbar month={month} onChange={(m) => { setPreview(null); setMonth(m); }}><span className="hint" style={{ margin: 0 }}>(month filter where applicable)</span></MonthToolbar>
      <Banner icon={<FiDownload size={15} />} style={{ marginBottom: 10 }}>Every register is generated live from the incentive records and the source registers, limited to the employees you may see. Formats: CSV, Excel (.xls), Print view.</Banner>
      <Loaded state={state}>
        {(reports) => (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))", gap: 12 }}>
              {reports.map((r) => (
                <div key={r.key} className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ fontWeight: 800, color: "var(--green-900)", fontSize: 12 }}>{r.title}</div>
                  <div className="hint" style={{ margin: 0, fontSize: 10 }}>{(r.headers || []).slice(0, 6).join(" · ")}{(r.headers || []).length > 6 ? " · …" : ""}</div>
                  <div className="inc-actions">
                    {["csv", "xls", "print"].map((fmt) => <button key={fmt} type="button" className="btn btn-outline btn-xs" disabled={busy === `${r.key}:${fmt}`} onClick={() => download(r, fmt)}>{fmt === "csv" ? "CSV" : fmt === "xls" ? "Excel" : "Print"}</button>)}
                    <button type="button" className="btn btn-ghost btn-xs" disabled={busy === `${r.key}:view`} onClick={() => view(r)}><FiEye size={12} /> View</button>
                  </div>
                </div>
              ))}
            </div>
            {preview ? (
              <div style={{ marginTop: 16 }}>
                <h3 style={{ fontSize: 13, color: "var(--green-900)", margin: "4px 0 8px" }}>{preview.title} <span className="hint" style={{ fontWeight: 400 }}>· {preview.rows.length} row(s)</span> <button type="button" className="btn btn-ghost btn-xs" onClick={() => setPreview(null)}>Close</button></h3>
                <TableShell headers={preview.headers} foot={`Generated ${String(preview.generated_at || "").replace("T", " ").slice(0, 19)} UTC`}>
                  {preview.rows.slice(0, 500).map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j}>{v === null || v === undefined ? "" : String(v)}</td>)}</tr>)}
                </TableShell>
              </div>
            ) : null}
          </>
        )}
      </Loaded>
    </>
  );
};

export default ReportsTab;
