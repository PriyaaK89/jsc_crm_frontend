// tabs/AssignmentTab.jsx — NEW (Incentive Management) · prototype renderAssignment + the Targets button on
// each row (decision 31). Assignments are effective-dated and kept as history when removed.
import React from "react";
import { FiPlus, FiTarget } from "react-icons/fi";
import { Badge, Banner, Loaded, TableShell, incMgmt, useInc, useLoad } from "../shared";
import { useSchemeModals } from "./schemeModals";

const AssignmentTab = () => {
  const { can, assignSchemeId, setAssignSchemeId, toast, toastErr, confirm } = useInc();
  const [modalEl, openModal] = useSchemeModals();
  const schemesState = useLoad(async () => (await incMgmt.schemes()).filter((s) => !s.v1 && ["Draft", "Published", "Active", "Paused"].includes(s.status)), []);
  const schemes = schemesState.data || [];
  const selectedId = schemes.some((s) => s.id === assignSchemeId) ? assignSchemeId : (schemes[0] || {}).id;
  const asg = useLoad(async () => (selectedId ? incMgmt.assignments({ scheme_id: selectedId }) : []), [selectedId]);
  const remove = async (a) => {
    if (!(await confirm(`Remove ${a.employee_name} from this scheme? Historical calculations are preserved and the assignment stays in history as Inactive.`, { ok: "Remove", danger: true }))) return;
    try { await incMgmt.unassign(a.id); toast("Assignment removed"); asg.reload(); } catch (e) { toastErr(e); }
  };
  return (
    <Loaded state={schemesState}>
      {() => (
        <>
          <Banner style={{ marginBottom: 10 }}>Assignments are <b>effective-dated</b> and layered on the employee master — no separate employee records are kept here. Removing an assignment keeps its history. Use <b>Targets</b> on a row to enter that employee's scheme targets.</Banner>
          <div className="tbl-tools" style={{ marginBottom: 10 }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }} htmlFor="asgnScheme">Scheme</label>
            <select className="control" id="asgnScheme" style={{ minWidth: 340, width: "auto" }} value={selectedId || ""} onChange={(e) => setAssignSchemeId(Number(e.target.value))}>
              {schemes.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name} ({s.status})</option>)}
            </select>
            {can.edit && selectedId ? <button type="button" className="btn btn-primary btn-sm" onClick={() => openModal({ kind: "assign", schemeId: selectedId, onDone: asg.reload })}><FiPlus size={13} /> Assign Employees…</button> : null}
            {selectedId ? <button type="button" className="btn btn-outline btn-sm" onClick={() => openModal({ kind: "targets", schemeId: selectedId })}><FiTarget size={13} /> All targets…</button> : null}
          </div>
          {!schemes.length ? <p className="hint">No Draft, Published, Active or Paused schemes.</p> : (
            <Loaded state={asg}>
              {(rows) => (
                <TableShell headers={["Employee", "Designation", "Effective From", "Effective To", "Status", "Assigned By", ""]} foot={`${rows.length} assignment(s)`}>
                  {rows.map((a) => (
                    <tr key={a.id}>
                      <td><b>{a.employee_name}</b><div className="hint" style={{ margin: 0, fontSize: 10 }}>{a.employee_id}{a.hq ? ` · ${a.hq}` : ""}</div></td>
                      <td>{a.desig || ""}</td><td>{a.effective_from || "—"}</td><td>{a.effective_to || "Open"}</td><td><Badge status={a.status} /></td>
                      <td>{a.assigned_by_name || a.assigned_by || "—"}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {a.status === "Active" ? <button type="button" className="btn btn-outline btn-xs" onClick={() => openModal({ kind: "targets", schemeId: selectedId, employeeId: a.employee_id })}><FiTarget size={12} /> Targets</button> : null}{" "}
                        {can.edit && a.status === "Active" ? <button type="button" className="btn btn-ghost btn-xs" onClick={() => remove(a)}>Remove</button> : null}
                      </td>
                    </tr>
                  ))}
                </TableShell>
              )}
            </Loaded>
          )}
          {modalEl}
        </>
      )}
    </Loaded>
  );
};

export default AssignmentTab;
