// Menu yang bentuknya bukan daftar biasa: pemantauan kontrak, rekrutmen, absensi, saldo cuti.
import { BriefcaseBusiness, CalendarClock, Download, Search, UserCheck, UserPlus, Users } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button, DateInput, Input, KpiCard, PillTabs, Select, StatusPill, Toast, WarningBox } from "../components";
import { DetailDrawer, person } from "../components/shared/ModulePage";
import { EmployeeCell, EmptyState, Field, LoadState, Modal, ModuleHeader } from "../components/shared/ModuleUI";
import { ApiError, messageOf, saveCsv, send, useApi } from "../lib/api";
import { addDays, daysUntil, formatDate, formatMonth, labelOf, today } from "../lib/config";
import { patchEmployee, useEmployeeList } from "../lib/employeeStore";
import { useCompanies, useSession } from "../store";
import type { Row } from "../types";
import type { Employee } from "../types/employee";
import { useCandidateConfig, useCandidates } from "./modules";

const TH = "border-b border-[#e5e7eb] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b7280]";
const TD = "px-4 py-3";

function useToast() {
  const [toast, setToast] = useState({ show: false, message: "" });
  return {
    notify: (message: string) => setToast({ show: true, message }),
    toast: <Toast show={toast.show} message={toast.message} onClose={() => setToast((current) => ({ ...current, show: false }))} />,
  };
}

function Table({ head, children, width = 900 }: { head: ReactNode[]; children: ReactNode; width?: number }) {
  return <div className="overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white"><div className="overflow-x-auto"><table className="w-full text-left text-[13px]" style={{ minWidth: width }}><thead className="bg-[#f9fafb]"><tr>{head.map((label, index) => <th key={index} className={TH}>{label}</th>)}</tr></thead><tbody>{children}</tbody></table></div></div>;
}
const ROW = "border-b border-[#e5e7eb] last:border-0 hover:bg-[#f5f3ff]/50";

function CompanySelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <Select aria-label="Company" value={value} onChange={(event) => onChange(event.target.value)}><option value="">Semua Company</option>{useCompanies().list.map((item) => <option key={item.id} value={item.id}>{item.code}</option>)}</Select>;
}

// ---------------------------------------------------------------------------
// Contract Monitoring
// ---------------------------------------------------------------------------

type Ending = Employee & { start: string; end: string; left: number };
const WINDOWS: [label: string, test: (left: number) => boolean][] = [
  ["Semua", () => true], ["Sudah lewat", (left) => left < 0], ["≤ 30 hari", (left) => left >= 0 && left <= 30], ["31–60 hari", (left) => left > 30 && left <= 60], ["61–90 hari", (left) => left > 60 && left <= 90], ["> 90 hari", (left) => left > 90],
];

function ContractModal({ employee, onClose, onDone }: { employee: Ending; onClose: () => void; onDone: (message: string) => void }) {
  const next = addDays(employee.end, 1);
  const [form, setForm] = useState({ status: "Contract", contract_start: next, contract_end: "", effective_date: next, change_reason: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });
  const contract = form.status === "Contract";
  const statusChanges = form.status !== employee.status;
  const save = async () => {
    setBusy(true);
    try {
      await patchEmployee(employee.dbId, {
        employment_status: form.status,
        ...(contract ? { contract_start: form.contract_start, contract_end: form.contract_end } : {}),
        ...(statusChanges ? { effective_date: form.effective_date, change_reason: form.change_reason } : {}),
      });
      onDone(contract ? `Kontrak ${employee.fullName} berlaku sampai ${formatDate(form.contract_end)}` : `${employee.fullName} menjadi karyawan tetap`);
      onClose();
    } catch (error) {
      setErrors(error instanceof ApiError && Object.keys(error.errors).length ? error.errors : { form: messageOf(error) });
      setBusy(false);
    }
  };
  const stray = Object.entries(errors).find(([key]) => !(key in form));
  return <Modal open onClose={onClose} title="Tindak lanjuti kontrak" footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Batal</Button><Button variant="accent" disabled={busy} onClick={save}>{busy ? "Menyimpan…" : "Simpan"}</Button></div>}>
    <div className="space-y-4">
      {stray && <WarningBox title="Belum dapat disimpan">{stray[1]}</WarningBox>}
      <p className="text-sm"><strong>{employee.fullName}</strong> · {employee.status} sampai {formatDate(employee.end)}</p>
      <Field label="Keputusan"><Select className="w-full" value={form.status} onChange={set("status")}><option value="Contract">{employee.status === "Contract" ? "Perpanjang kontrak (PKWT)" : "Lanjut sebagai kontrak (PKWT)"}</option><option value="Permanent">Jadikan karyawan tetap (PKWTT)</option></Select></Field>
      {contract && <div className="grid gap-4 sm:grid-cols-2"><Field label="Contract Start *" error={errors.contract_start}><DateInput value={form.contract_start} onChange={set("contract_start")} /></Field><Field label="Contract End *" error={errors.contract_end}><DateInput value={form.contract_end} onChange={set("contract_end")} /></Field></div>}
      {statusChanges && <div className="grid gap-4 sm:grid-cols-2"><Field label="Effective Date *" error={errors.effective_date}><DateInput value={form.effective_date} onChange={set("effective_date")} /></Field><Field label="Reason for Change *" error={errors.change_reason}><Input value={form.change_reason} onChange={set("change_reason")} /></Field></div>}
      <p className="text-[11px] text-[#9ca3af]">Tidak dilanjutkan? Proses lewat Employee Offboarding. Simpan dokumen kontrak barunya di Document Management.</p>
    </div>
  </Modal>;
}

export function ContractMonitoring() {
  const { employees, loading, error } = useEmployeeList();
  const { canWrite } = useSession();
  const { code } = useCompanies();
  const { notify, toast } = useToast();
  const [view, setView] = useState("Semua");
  const [company, setCompany] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Ending | null>(null);
  const rows = employees.filter((item) => ["Contract", "Intern", "Probation"].includes(item.status)).map<Ending>((item) => {
    const [start, end] = item.status === "Probation" ? [item.probationStart, item.probationEnd] : [item.contractStart, item.contractEnd];
    return { ...item, start, end, left: daysUntil(end) };
  }).sort((a, b) => a.left - b.left)
    .filter((item) => (!company || item.company === code(Number(company))) && (!search || `${item.fullName} ${item.id}`.toLowerCase().includes(search.toLowerCase())));
  const visible = rows.filter((item) => WINDOWS.find(([label]) => label === view)![1](item.left));
  return <div className="space-y-6">
    <ModuleHeader title="Contract Monitoring" subtitle={`${rows.length} kontrak, magang, dan probation · diurutkan dari yang paling dekat berakhir`} />
    {error || loading ? <LoadState loading={loading} error={error} /> : <>
      <PillTabs tabs={WINDOWS.map(([label, test]) => ({ label, count: rows.filter((item) => test(item.left)).length }))} active={view} onChange={setView} />
      <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4"><div className="grid gap-3 md:grid-cols-3"><div className="relative md:col-span-2"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#9ca3af]" /><Input className="pl-9" placeholder="Nama atau Employee ID" value={search} onChange={(event) => setSearch(event.target.value)} /></div><CompanySelect value={company} onChange={setCompany} /></div></div>
      {!visible.length ? <EmptyState icon={<CalendarClock />} title="Tidak ada kontrak di rentang ini." /> : <Table head={["Karyawan", "Company", "Position", "Status", "Mulai", "Berakhir", "Sisa", "Action"]} width={1050}>{visible.map((item) => <tr key={item.dbId} className={ROW}>
        <td className={TD}><EmployeeCell employee={item} /><span className="ml-12 font-mono text-[10px] text-[#9ca3af]">{item.id}</span></td><td className={TD}>{item.company}</td><td className={TD}>{item.position}</td><td className={TD}><StatusPill status={item.status} /></td><td className={TD}>{formatDate(item.start)}</td><td className={TD}>{formatDate(item.end)}</td>
        <td className={TD}><span className={`font-semibold ${item.left < 0 ? "text-[#b91c1c]" : item.left <= 30 ? "text-[#b45309]" : ""}`}>{item.left < 0 ? `Lewat ${-item.left} hari` : `${item.left} hari`}</span></td>
        <td className={TD}>{item.hasOpenOffboarding ? <span className="text-[11px] text-[#b45309]">offboarding berjalan</span> : canWrite && <Button variant="secondary" className="px-3 py-1.5" onClick={() => setSelected(item)}>Tindak lanjuti</Button>}</td>
      </tr>)}</Table>}
    </>}
    {selected && <ContractModal employee={selected} onClose={() => setSelected(null)} onDone={notify} />}
    {toast}
  </div>;
}

// ---------------------------------------------------------------------------
// Rekrutmen
// ---------------------------------------------------------------------------

const PIPELINE = ["Applied", "Screening", "HR Interview", "User Interview", "Offering", "Hired"];
const CLOSED = ["Rejected", "Withdrawn"];

function Bars({ title, note, rows }: { title: string; note: string; rows: [label: string, value: number][] }) {
  const max = Math.max(1, ...rows.map(([, value]) => value));
  return <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5"><h2 className="text-sm font-bold">{title}</h2><p className="mt-1 text-[11px] text-[#9ca3af]">{note}</p><div className="mt-5 space-y-3">{rows.map(([label, value]) => <div key={label} className="grid grid-cols-[112px_1fr_32px] items-center gap-3 text-xs"><span className="text-[#4b5563]">{label}</span><span className="h-2.5 overflow-hidden rounded-full bg-[#f3f4f6]"><span className="block h-full rounded-full bg-[#6d28d9]" style={{ width: `${value / max * 100}%` }} /></span><span className="text-right font-semibold tabular-nums">{value}</span></div>)}</div></section>;
}

export function RecruitmentDashboard() {
  const requests = useApi<Row[]>("/hr/manpower-requests");
  const vacancies = useApi<Row[]>("/hr/vacancies");
  const candidates = useCandidates();
  const { code } = useCompanies();
  const loads = [requests, vacancies, candidates];
  const error = loads.find((item) => item.error)?.error ?? "";
  const people = candidates.data ?? [];
  const count = (key: string, value: string) => people.filter((item) => item[key] === value).length;
  const open = (vacancies.data ?? []).filter((item) => item.status === "Open");
  const sources = [...new Set(people.map((item) => item.source as string))].map<[string, number]>((item) => [item, count("source", item)]).sort((a, b) => b[1] - a[1]);
  const icon = "size-4 text-[#6d28d9]";
  return <div className="space-y-6">
    <ModuleHeader title="Recruitment Dashboard" subtitle="Ringkasan permintaan, lowongan, dan kandidat" />
    {error || loads.some((item) => item.loading) ? <LoadState loading={!error} error={error} /> : <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="RFS menunggu keputusan" value={requests.data!.filter((item) => item.status === "Pending").length} icon={<UserPlus className={icon} />} />
        <KpiCard label="Lowongan dibuka" value={open.length} detail={`${open.reduce((sum, item) => sum + Math.max(0, item.headcount - item.hired_count), 0)} posisi belum terisi`} icon={<BriefcaseBusiness className={icon} />} />
        <KpiCard label="Kandidat dalam proses" value={people.filter((item) => item.stage !== "Hired" && !CLOSED.includes(item.stage)).length} detail={`${people.length} kandidat seluruhnya`} icon={<Users className={icon} />} />
        <KpiCard label="Diterima" value={count("stage", "Hired")} detail={`${people.filter((item) => item.stage === "Hired" && !item.employee_id).length} belum dibuatkan data karyawan`} icon={<UserCheck className={icon} />} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2"><Bars title="Kandidat per tahap" note="Posisi kandidat saat ini" rows={[...PIPELINE, ...CLOSED].map((stage) => [stage, count("stage", stage)])} /><Bars title="Sumber kandidat" note="Seluruh kandidat yang tercatat" rows={sources.length ? sources : [["Belum ada", 0]]} /></div>
      {open.length > 0 && <Table head={["Lowongan dibuka", "Company", "Kandidat", "Terisi", "Ditutup"]}>{open.map((item) => <tr key={item.id} className={ROW}><td className={`${TD} font-semibold`}>{item.title}</td><td className={TD}>{code(item.entity_id)}</td><td className={TD}>{item.candidate_count}</td><td className={TD}>{item.hired_count}/{item.headcount}</td><td className={TD}>{formatDate(item.close_date)}</td></tr>)}</Table>}
    </>}
  </div>;
}

export function RecruitmentTracking() {
  const { data, loading, error } = useCandidates();
  const { canWrite } = useSession();
  const { code } = useCompanies();
  const config = useCandidateConfig();
  const { notify, toast } = useToast();
  const [company, setCompany] = useState("");
  const [vacancy, setVacancy] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [over, setOver] = useState("");
  const rows = (data ?? []).filter((item) => !company || item.entity_id === Number(company));
  const vacancies = [...new Map(rows.map((item) => [item.vacancy_id, item.vacancy_title as string]))];
  const shown = rows.filter((item) => !vacancy || item.vacancy_id === Number(vacancy));
  const move = async (id: number, stage: string) => {
    const item = rows.find((entry) => entry.id === id);
    if (!item || item.stage === stage) return;
    try { await send("POST", `/hr/candidates/${id}/move`, { stage }); notify(`${item.full_name} dipindah ke ${stage}`); } catch (reason) { notify(messageOf(reason)); }
  };
  return <div className="space-y-6">
    <ModuleHeader title="Recruitment Tracking" subtitle={canWrite ? "Geser kartu ke tahap berikutnya, atau pilih tahapnya di kartu" : "Posisi setiap kandidat"} actions={<><CompanySelect value={company} onChange={(value) => { setCompany(value); setVacancy(""); }} /><Select aria-label="Lowongan" value={vacancy} onChange={(event) => setVacancy(event.target.value)}><option value="">Semua Lowongan</option>{vacancies.map(([id, title]) => <option key={id} value={id}>{title}</option>)}</Select></>} />
    {error || loading ? <LoadState loading={loading} error={error} /> : !rows.length ? <EmptyState icon={<Users />} title="Belum ada kandidat." text="Tambahkan kandidat di menu Candidate Database." /> :
      <div className="flex gap-4 overflow-x-auto pb-4">{[...PIPELINE, ...CLOSED].map((stage) => {
        const cards = shown.filter((item) => item.stage === stage);
        return <section key={stage} aria-label={stage} onDragOver={(event) => { if (canWrite) { event.preventDefault(); setOver(stage); } }} onDragLeave={() => setOver("")} onDrop={(event) => { event.preventDefault(); setOver(""); move(Number(event.dataTransfer.getData("text/plain")), stage); }} className={`w-[248px] shrink-0 rounded-2xl border p-3 transition ${over === stage ? "border-[#a78bfa] bg-[#f5f3ff]" : "border-[#e5e7eb] bg-white"}`}>
          <div className="mb-3 flex items-center justify-between px-1"><StatusPill status={stage} /><span className="text-xs font-semibold text-[#6b7280]">{cards.length}</span></div>
          <div className="min-h-24 space-y-2">{cards.map((item) => <article key={item.id} draggable={canWrite && !item.employee_id} onDragStart={(event) => event.dataTransfer.setData("text/plain", String(item.id))} className="rounded-xl border border-[#e5e7eb] bg-white p-3 hover:border-[#ddd6fe]">
            <button className="block w-full text-left" onClick={() => setOpenId(item.id)}><span className="block text-[13px] font-semibold">{item.full_name}</span><span className="mt-0.5 block text-[11px] text-[#6b7280]">{item.vacancy_title} · {code(item.entity_id)}</span></button>
            {item.employee_id ? <p className="mt-2 text-[11px] font-medium text-[#047857]">Karyawan {item.employee_code}</p> : canWrite && <Select aria-label={`Tahap ${item.full_name}`} className="mt-2 h-8 w-full px-2 text-xs" value={item.stage} onChange={(event) => move(item.id, event.target.value)}>{[...PIPELINE, ...CLOSED].map((option) => <option key={option}>{option}</option>)}</Select>}
          </article>)}</div>
        </section>;
      })}</div>}
    <DetailDrawer config={config} id={openId} onClose={() => setOpenId(null)} notify={notify} />
    {toast}
  </div>;
}

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

const ATTENDANCE_LABELS: Record<string, string> = { Present: "Hadir", WFH: "WFH", "Field Duty": "Dinas Lapangan", Sick: "Sakit", Permit: "Izin", Absent: "Alpa", Leave: "Cuti" };
const hhmm = (value: string | null) => value ? value.slice(0, 5) : "";

export function DailyAttendance({ tabs }: { tabs: ReactNode }) {
  const { canWrite, meta } = useSession();
  const { code } = useCompanies();
  const { notify, toast } = useToast();
  const [date, setDate] = useState(today());
  const [company, setCompany] = useState("");
  const { data, loading, error } = useApi<Row[]>(date ? `/hr/attendance?date=${date}${company ? `&entity_id=${company}` : ""}` : null);
  const [edits, setEdits] = useState<Record<number, Row>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => setEdits({}), [data]);
  const rows = (data ?? []).map((item) => edits[item.employee_id] ?? item);
  const dirty = Object.values(edits);
  const edit = (item: Row, patch: Partial<Row>) => setEdits((current) => ({ ...current, [item.employee_id]: { ...item, ...patch } }));
  const leaveEdits = (work: () => void) => { if (!dirty.length || window.confirm("Perubahan absensi belum disimpan. Lanjutkan tanpa menyimpan?")) work(); };
  const fill = () => setEdits((current) => ({ ...current, ...Object.fromEntries(rows.filter((item) => !item.status && !item.leave_type).map((item) => [item.employee_id, { ...item, status: "Present" }])) }));
  const save = async () => {
    setBusy(true);
    try {
      await send("PUT", "/hr/attendance", { date, rows: dirty.map((item) => ({ employee_id: item.employee_id, status: item.status || null, check_in: hhmm(item.check_in), check_out: hhmm(item.check_out), note: item.note })) });
      notify(`Absensi ${dirty.length} karyawan disimpan`);
    } catch (reason) { notify(messageOf(reason)); } finally { setBusy(false); }
  };
  const filled = rows.filter((item) => item.status || item.leave_type).length;
  return <div className="space-y-6">
    <ModuleHeader title="Attendance" subtitle={`${formatDate(date)} · ${filled} dari ${rows.length} karyawan tercatat`} actions={canWrite && <><Button variant="secondary" disabled={filled === rows.length} onClick={fill}>Isi sisanya Hadir</Button><Button variant="accent" disabled={!dirty.length || busy} onClick={save}>{busy ? "Menyimpan…" : `Simpan${dirty.length ? ` (${dirty.length})` : ""}`}</Button></>} />
    {tabs}
    <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><DateInput aria-label="Tanggal" value={date} max={today()} onChange={(event) => { const value = event.target.value; leaveEdits(() => setDate(value)); }} /><CompanySelect value={company} onChange={(value) => leaveEdits(() => setCompany(value))} /></div></div>
    {error || loading ? <LoadState loading={loading} error={error} /> : !rows.length ? <EmptyState icon={<Users />} title="Tidak ada karyawan yang bekerja di tanggal ini." /> : <Table head={["Karyawan", "Company", "Status", "Masuk", "Pulang", "Catatan"]}>{rows.map((item) => <tr key={item.employee_id} className={`${ROW} ${edits[item.employee_id] ? "bg-[#fffbeb]" : ""}`}>
      <td className={TD}>{person(item)}</td><td className={TD}>{code(item.entity_id)}</td>
      {item.leave_type ? <td className={TD} colSpan={4}><span className="text-[#6d28d9]">Cuti · {labelOf(item.leave_type)}</span></td> : canWrite ? <>
        <td className={TD}><Select aria-label={`Status ${item.full_name}`} value={item.status ?? ""} onChange={(event) => edit(item, { status: event.target.value })}><option value="">Belum diisi</option>{meta!.attendance_statuses.map((status) => <option key={status} value={status}>{ATTENDANCE_LABELS[status]}</option>)}</Select></td>
        {(["check_in", "check_out"] as const).map((key) => <td key={key} className={TD}><Input type="time" aria-label={`${key === "check_in" ? "Masuk" : "Pulang"} ${item.full_name}`} className="min-w-28" disabled={!item.status} value={hhmm(item[key])} onChange={(event) => edit(item, { [key]: event.target.value })} /></td>)}
        <td className={TD}><Input aria-label={`Catatan ${item.full_name}`} className="min-w-40" maxLength={255} disabled={!item.status} value={item.note ?? ""} onChange={(event) => edit(item, { note: event.target.value })} /></td>
      </> : <><td className={TD}>{ATTENDANCE_LABELS[item.status] ?? "Belum diisi"}</td><td className={TD}>{hhmm(item.check_in) || "—"}</td><td className={TD}>{hhmm(item.check_out) || "—"}</td><td className={TD}>{item.note ?? "—"}</td></>}
    </tr>)}</Table>}
    {toast}
  </div>;
}

export function AttendanceRecap({ tabs }: { tabs: ReactNode }) {
  const { meta } = useSession();
  const { code } = useCompanies();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [company, setCompany] = useState("");
  const { data, loading, error } = useApi<Row[]>(month ? `/hr/attendance/recap?month=${month}${company ? `&entity_id=${company}` : ""}` : null);
  const statuses = [...meta!.attendance_statuses, "Leave"];
  const rows = data ?? [];
  const exportCsv = () => saveCsv(`absensi-${month}.csv`, [["Employee ID", "Nama", "Company", ...statuses.map((status) => ATTENDANCE_LABELS[status])], ...rows.map((item) => [item.employee_code, item.full_name, code(item.entity_id), ...statuses.map((status) => item[status] as number)])]);
  return <div className="space-y-6">
    <ModuleHeader title="Attendance" subtitle={month ? `Rekap ${formatMonth(month)}` : "Pilih bulan"} actions={<Button variant="secondary" disabled={!rows.length} onClick={exportCsv}><Download className="size-4" />Export CSV</Button>} />
    {tabs}
    <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Input type="month" aria-label="Bulan" value={month} max={today().slice(0, 7)} onChange={(event) => setMonth(event.target.value)} /><CompanySelect value={company} onChange={setCompany} /></div></div>
    {error || loading ? <LoadState loading={loading} error={error} /> : !rows.length ? <EmptyState icon={<Users />} title="Tidak ada karyawan di bulan ini." /> : <Table head={["Karyawan", "Company", ...statuses.map((status) => ATTENDANCE_LABELS[status])]}>{rows.map((item) => <tr key={item.employee_id} className={ROW}><td className={TD}>{person(item)}</td><td className={TD}>{code(item.entity_id)}</td>{statuses.map((status) => <td key={status} className={`${TD} tabular-nums ${item[status] ? "font-semibold" : "text-[#9ca3af]"}`}>{item[status]}</td>)}</tr>)}</Table>}
  </div>;
}

// ---------------------------------------------------------------------------
// Saldo cuti
// ---------------------------------------------------------------------------

export function LeaveBalances({ tabs }: { tabs: ReactNode }) {
  const { code } = useCompanies();
  const thisYear = Number(today().slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [company, setCompany] = useState("");
  const { data, loading, error } = useApi<Row[]>(`/hr/leave-balances?year=${year}${company ? `&entity_id=${company}` : ""}`);
  const rows = data ?? [];
  return <div className="space-y-6">
    <ModuleHeader title="Leave Management" subtitle={`Saldo cuti tahunan ${year} · 12 hari setelah 12 bulan bekerja`} />
    {tabs}
    <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Select aria-label="Tahun" value={year} onChange={(event) => setYear(Number(event.target.value))}>{[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map((item) => <option key={item}>{item}</option>)}</Select><CompanySelect value={company} onChange={setCompany} /></div></div>
    {error || loading ? <LoadState loading={loading} error={error} /> : !rows.length ? <EmptyState icon={<Users />} title="Belum ada karyawan." /> : <Table head={["Karyawan", "Company", "Berhak sejak", "Hak", "Terpakai", "Menunggu", "Sisa"]}>{rows.map((item) => <tr key={item.employee_id} className={ROW}><td className={TD}>{person(item)}</td><td className={TD}>{code(item.entity_id)}</td><td className={TD}>{formatDate(item.eligible_from)}</td><td className={TD}>{item.entitlement}</td><td className={TD}>{item.used}</td><td className={TD}>{item.pending}</td><td className={`${TD} font-semibold`}>{item.remaining}</td></tr>)}</Table>}
  </div>;
}
