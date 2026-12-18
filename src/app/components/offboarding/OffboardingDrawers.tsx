import { Info, Paperclip } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, DateInput, Drawer, Input, Select, StatusPill, Textarea, WarningBox } from "../../components";
import { ApiError, fetchBlob, messageOf, saveBlob, useApi } from "../../lib/api";
import { formatDate, formatDateTime, today } from "../../lib/config";
import { useEmployees } from "../../lib/employeeStore";
import { createOffboarding, offboardingStep, saveChecklist as storeChecklist, useOffboardingDetail } from "../../lib/offboardingStore";
import { useSession } from "../../store";
import type { Row } from "../../types";
import type { OffboardingCase, OffboardingPath } from "../../types/offboarding";
import { Field, Modal } from "../shared/ModuleUI";

export function NewOffboardingDrawer({ open, path, onClose, onCreated }: { open: boolean; path: OffboardingPath; onClose: () => void; onCreated: (caseNumber: string) => void }) {
  const employees = useEmployees();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ employeeId: "", resignationDate: "", lastWorkingDate: "", reason: "", attachments: [] as File[] });
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { if (open) { setForm({ employeeId: "", resignationDate: "", lastWorkingDate: "", reason: "", attachments: [] }); setErrors({}); } }, [open, path]);
  const available = employees.filter((employee) => employee.status !== "Resigned" && !employee.hasOpenOffboarding);
  const employee = employees.find((item) => item.id === form.employeeId);
  const submit = async () => {
    const next: Record<string, string> = {};
    if (!form.employeeId) next.employeeId = "Employee wajib dipilih";
    if (!form.resignationDate) next.resignationDate = "Resignation Date wajib diisi";
    if (!form.lastWorkingDate) next.lastWorkingDate = "Last Working Date wajib diisi";
    if (form.resignationDate && form.lastWorkingDate && form.lastWorkingDate < form.resignationDate) next.lastWorkingDate = "Last working date tidak boleh sebelum tanggal resign";
    if (form.reason.trim().length < 10) next.reason = "Alasan minimal 10 karakter";
    if (path === "Employee" && !form.attachments.length) next.attachments = "Resignation Letter Attachment wajib diunggah";
    setErrors(next);
    if (Object.keys(next).length || !employee || saving) return;
    setSaving(true);
    try {
      const item = await createOffboarding({ employeeDbId: employee.dbId, path, resignationDate: form.resignationDate, lastWorkingDate: form.lastWorkingDate, reason: form.reason.trim(), files: form.attachments });
      onCreated(item.case_number);
      onClose();
    } catch (error) {
      setErrors({ form: messageOf(error), ...(error instanceof ApiError && error.errors.files ? { attachments: error.errors.files } : {}) });
    } finally { setSaving(false); }
  };
  const title = path === "HR Initiated" ? "HR-Initiated Resignation" : "Catat Pengajuan Resign";
  return <Drawer open={open} onClose={onClose} title={title} footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Batal</Button><Button variant="accent" disabled={saving} onClick={submit}>{saving ? "Menyimpan…" : path === "HR Initiated" ? "Buat Pengajuan & Mulai Offboarding" : "Kirim Pengajuan"}</Button></div>}>
    <div className="space-y-5">
      {errors.form && <WarningBox title="Pengajuan belum tersimpan">{errors.form}</WarningBox>}
      <div className="flex gap-3 rounded-xl border border-[#ddd6fe] bg-[#f5f3ff] p-4 text-xs leading-5 text-[#5b21b6]"><Info className="mt-0.5 size-4 shrink-0" />{path === "HR Initiated" ? "Pengajuan dibuat atas nama karyawan. Checklist offboarding langsung dibuat." : "Catat surat resign yang diterima dari karyawan. Kasusnya menunggu diproses HR."}</div>
      <Field label="Employee *" error={errors.employeeId} hint="Karyawan Resigned atau yang memiliki kasus aktif tidak dapat dipilih."><Select className="w-full" value={form.employeeId} onChange={(event) => setForm((current) => ({ ...current, employeeId: event.target.value }))}><option value="">Pilih karyawan</option>{available.map((item) => <option key={item.id} value={item.id}>{item.id} — {item.fullName}</option>)}</Select></Field>
      <Field label="Company"><Input disabled value={employee ? employee.company : ""} /></Field>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Resignation Date *" error={errors.resignationDate}><DateInput value={form.resignationDate} onChange={(event) => setForm((current) => ({ ...current, resignationDate: event.target.value }))} /></Field><Field label="Last Working Date *" error={errors.lastWorkingDate}><DateInput value={form.lastWorkingDate} onChange={(event) => setForm((current) => ({ ...current, lastWorkingDate: event.target.value }))} /></Field></div>
      <Field label="Reason for Resignation *" error={errors.reason}><Textarea value={form.reason} onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))} /></Field>
      <Field label={path === "Employee" ? "Resignation Letter Attachment *" : "Supporting Documents"} error={errors.attachments} hint="PDF, DOC, DOCX, JPG, PNG. Maksimal 5 MB per file, 5 file."><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[#d1d5db] p-4 hover:border-[#a78bfa]"><Paperclip className="size-5 text-[#6d28d9]" /><span className="text-xs">{form.attachments.length ? form.attachments.map((file) => file.name).join(", ") : "Pilih file"}</span><input type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" className="sr-only" onChange={(event) => setForm((current) => ({ ...current, attachments: Array.from(event.target.files || []) }))} /></label></Field>
    </div>
  </Drawer>;
}

export function OffboardingDetailDrawer({ item, open, onClose, onMessage }: { item: OffboardingCase | null; open: boolean; onClose: () => void; onMessage: (message: string) => void }) {
  const { canWrite } = useSession();
  const { detail, error } = useOffboardingDetail(open && item ? item.dbId : null);
  const assets = useApi<Row[]>(open && item ? `/hr/assets?holder_employee_id=${item.employeeDbId}` : null).data ?? [];
  const [checklist, setChecklist] = useState(detail?.checklist ?? []);
  const [saved, setSaved] = useState(true);
  const [busy, setBusy] = useState(false);
  const [cancelReason, setCancelReason] = useState<string | null>(null);
  useEffect(() => { setChecklist(detail?.checklist ?? []); setSaved(true); }, [detail]);
  if (!item) return null;
  const latest = detail ?? { ...item, checklist: [], files: [] };
  const completed = checklist.filter((task) => task.status === "Completed").length;
  const allCompleted = checklist.length > 0 && completed === checklist.length;
  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    try { onMessage(await work()); } catch (reason) { onMessage(messageOf(reason)); } finally { setBusy(false); }
  };
  const cancel = () => run(async () => { await offboardingStep(latest.dbId, "cancel", { reason: cancelReason }); setCancelReason(null); return "Kasus offboarding dibatalkan"; });
  const process = () => run(async () => { await offboardingStep(latest.dbId, "process"); return "Pengajuan masuk proses offboarding"; });
  const saveChecklist = () => run(async () => { await storeChecklist(latest.dbId, checklist.map((task) => ({ task_no: task.id, is_done: task.status === "Completed" }))); return "Checklist berhasil disimpan"; });
  const complete = () => run(async () => {
    await offboardingStep(latest.dbId, "complete");
    return latest.lastWorkingDate > today() ? `Offboarding selesai. Status Resigned berlaku pada ${formatDate(latest.lastWorkingDate)}.` : "Offboarding selesai dan status karyawan menjadi Resigned.";
  });
  const download = (file: { id: number; original_name: string }) => run(async () => { saveBlob(await fetchBlob(`/offboardings/${latest.dbId}/files/${file.id}`), file.original_name); return `${file.original_name} diunduh`; });
  return <Drawer wide open={open} onClose={onClose} title={`Offboarding ${latest.id}`} footer={<div className="flex flex-wrap justify-end gap-2">{canWrite && latest.status === "Pending Review" && <><Button variant="danger" disabled={busy} onClick={() => setCancelReason("")}>Batalkan</Button><Button variant="accent" disabled={busy} onClick={process}>Proses Pengajuan</Button></>}{canWrite && latest.status === "In Progress" && <><Button variant="danger" disabled={busy} onClick={() => setCancelReason("")}>Batalkan</Button><Button variant="secondary" disabled={saved || busy} onClick={saveChecklist}>Simpan Checklist</Button><span title={!allCompleted ? "Selesaikan seluruh tugas terlebih dahulu" : !saved ? "Simpan checklist sebelum menyelesaikan" : ""}><Button variant="accent" disabled={!allCompleted || !saved || busy} onClick={complete}>Selesaikan Offboarding</Button></span></>}{(!canWrite || latest.status === "Completed" || latest.status === "Cancelled") && <Button variant="secondary" onClick={onClose}>Tutup</Button>}</div>}>
    <div className="space-y-6">
      {error && <p role="alert" className="text-sm text-[#b91c1c]">{error}</p>}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e5e7eb] p-5 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-lg font-bold">{latest.employeeName}</p><p className="mt-1 font-mono text-xs text-[#6b7280]">{latest.employeeId} · {latest.company} · {latest.position}</p></div><StatusPill status={latest.status} /></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[["Jalur", latest.path], ["Resignation Date", formatDate(latest.resignationDate)], ["Last Working Date", formatDate(latest.lastWorkingDate)], ["Submitted By", latest.submittedBy], ["Submitted At", formatDateTime(latest.submittedAt)], ["Processed By", latest.processedBy || "—"]].map(([label, value]) => <div key={label}><p className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#9ca3af]">{label}</p><p className="mt-1 text-sm font-medium">{value}</p></div>)}</div>
      <div><p className="text-xs font-semibold text-[#6b7280]">Reason</p><p className="mt-1.5 text-sm leading-6">{latest.reason}</p></div>
      <div><p className="text-xs font-semibold text-[#6b7280]">Attachments</p>{latest.files.length ? <div className="mt-2 flex flex-wrap gap-2">{latest.files.map((file) => <button key={file.id} onClick={() => download(file)} className="flex items-center gap-2 rounded-xl border border-[#e5e7eb] px-3 py-2 text-xs font-semibold hover:border-[#ddd6fe] hover:bg-[#f5f3ff]"><Paperclip className="size-3.5 text-[#6d28d9]" />{file.original_name}</button>)}</div> : <p className="mt-1.5 text-sm">—</p>}</div>
      {latest.status === "Cancelled" && <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#b91c1c]"><strong>Alasan pembatalan:</strong> {latest.cancelReason}</div>}
      {assets.length > 0 && latest.status !== "Cancelled" && <WarningBox title={`${assets.length} aset masih dipegang karyawan ini`}>{assets.map((asset) => `${asset.asset_code} ${asset.name}`).join(", ")}. Terima kembali lewat menu Asset & Nomor Surat.</WarningBox>}
      {latest.checklist.length > 0 && <section><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold">Offboarding Checklist ({completed}/{checklist.length})</h3><span className="text-xs text-[#6b7280]">{Math.round(completed / checklist.length * 100)}%</span></div><div className="mb-4 h-2 overflow-hidden rounded-full bg-[#e5e7eb]"><div className="h-full bg-[#10b981] transition-all" style={{ width: `${completed / checklist.length * 100}%` }} /></div><div className="space-y-2">{checklist.map((task) => <label key={task.id} className={`flex items-center gap-3 rounded-xl border p-3 ${task.status === "Completed" ? "border-[#a7f3d0] bg-[#ecfdf5]" : "border-[#e5e7eb]"}`}><input type="checkbox" disabled={!canWrite || latest.status !== "In Progress"} checked={task.status === "Completed"} onChange={(event) => { setChecklist((items) => items.map((entry) => entry.id === task.id ? { ...entry, status: event.target.checked ? "Completed" : "Pending" } : entry)); setSaved(false); }} className="size-4 accent-[#10b981]" /><span className="flex-1"><span className="block text-sm font-semibold">{task.id}. {task.name}</span><span className="text-[11px] text-[#6b7280]">{task.responsible}</span></span><span className="text-[11px] font-semibold">{task.status}</span></label>)}</div></section>}
    </div>
    <Modal open={cancelReason !== null} onClose={() => setCancelReason(null)} title="Batalkan offboarding" footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setCancelReason(null)}>Kembali</Button><Button variant="danger" disabled={busy || (cancelReason ?? "").trim().length < 5} onClick={cancel}>Batalkan Kasus</Button></div>}>
      <Field label="Alasan pembatalan *" hint="Minimal 5 karakter"><Textarea value={cancelReason ?? ""} onChange={(event) => setCancelReason(event.target.value)} /></Field>
    </Modal>
  </Drawer>;
}
