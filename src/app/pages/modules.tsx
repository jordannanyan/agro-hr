// Menu HR yang bentuknya daftar + detail. Perilaku umumnya ada di ModulePage.
import { useEffect, useState, type ReactNode } from "react";
import { Button, Input, PillTabs, WarningBox } from "../components";
import { EmployeeFormDrawer } from "../components/employee/EmployeeDrawers";
import ModulePage, { company, dateColumn, moneyColumn, person, pill, type ModuleConfig } from "../components/shared/ModulePage";
import { messageOf, saveCsv, send, useApi } from "../lib/api";
import { daysUntil, formatDate, formatMoney, formatMonth, labelOf } from "../lib/config";
import { useCompanies, useSession } from "../store";
import type { Row } from "../types";

type Notify = (message: string) => void;
const code = (key: string) => (row: Row) => <span className="font-mono text-xs font-semibold">{row[key]}</span>;
const identity = (row: Row) => `${row.employee_code} · ${row.position} · ${row.entity_name}`;

function Progress({ done, total }: { done: number; total: number }) {
  return <div className="flex min-w-24 items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#e5e7eb]"><div className="h-full bg-[#10b981]" style={{ width: `${total ? Math.min(100, done / total * 100) : 0}%` }} /></div><span className="text-[11px]">{done}/{total}</span></div>;
}

function Expiry({ date }: { date: string | null }) {
  if (!date) return <>—</>;
  const left = daysUntil(date);
  return <span>{formatDate(date)}{left <= 60 && <span className={`block text-[10px] font-medium ${left < 0 ? "text-[#b91c1c]" : "text-[#b45309]"}`}>{left < 0 ? "sudah lewat" : left === 0 ? "berakhir hari ini" : `${left} hari lagi`}</span>}</span>;
}

/** Halaman dengan beberapa bagian, mis. Asset & Nomor Surat. */
export function Tabbed({ parts }: { parts: { label: string; page: (tabs: ReactNode) => ReactNode }[] }) {
  const [active, setActive] = useState(parts[0].label);
  return <div key={active}>{parts.find((part) => part.label === active)!.page(<PillTabs tabs={parts.map(({ label }) => ({ label }))} active={active} onChange={setActive} />)}</div>;
}

// ---------------------------------------------------------------------------
// Contract & Documents
// ---------------------------------------------------------------------------

export function DocumentManagement() {
  const { code: companyCode } = useCompanies();
  return <ModulePage config={{
    resource: "documents", title: "Document Management", noun: "dokumen", addLabel: "Tambah Dokumen",
    empty: "Simpan KTP, kontrak, ijazah, dan dokumen karyawan lainnya di sini.",
    columns: [
      { key: "full_name", label: "Karyawan", render: person }, company(companyCode), { key: "document_type", label: "Jenis" }, { key: "title", label: "Judul" },
      { key: "document_number", label: "Nomor" }, { key: "expires_date", label: "Berlaku sampai", render: (row) => <Expiry date={row.expires_date} /> },
      { key: "file_count", label: "Berkas", render: (row) => row.file_count ? `${row.file_count} file` : <span className="text-[#b45309]">belum ada</span> },
    ],
    heading: (row) => row.title, subheading: (row) => `${row.full_name} · ${identity(row)}`,
    info: (row) => [["Jenis", row.document_type], ["Nomor", row.document_number], ["Terbit", formatDate(row.issued_date)], ["Berlaku sampai", <Expiry date={row.expires_date} />], ["Catatan", row.notes]],
  }} />;
}

// ---------------------------------------------------------------------------
// Recruitment & Onboarding
// ---------------------------------------------------------------------------

export function ManpowerRequests() {
  const { code: companyCode } = useCompanies();
  return <ModulePage config={{
    resource: "manpower-requests", title: "Manpower Request (RFS)", noun: "permintaan", addLabel: "Buat Permintaan",
    empty: "Lowongan bisa dibuka dari permintaan yang sudah disetujui.",
    columns: [
      { key: "request_number", label: "Nomor", render: code("request_number") }, company(companyCode), { key: "position", label: "Position" }, { key: "department", label: "Department" },
      { key: "hired_count", label: "Terisi", render: (row) => <Progress done={row.hired_count} total={row.headcount} /> }, dateColumn("needed_date", "Dibutuhkan"), { key: "status", label: "Status", render: pill("status") },
    ],
    heading: (row) => row.position, subheading: (row) => `${row.request_number} · ${row.entity_name} · ${row.department}`,
    info: (row) => [["Jumlah orang", row.headcount], ["Sudah terisi", row.hired_count], ["Employment Type", row.employment_type], ["Jenis kebutuhan", row.request_type], ["Work Location", row.work_location], ["Dibutuhkan", formatDate(row.needed_date)], ["Alasan", row.reason]],
  }} />;
}

export function JobVacancies() {
  const { code: companyCode } = useCompanies();
  return <ModulePage config={{
    resource: "vacancies", title: "Job Vacancy", noun: "lowongan", addLabel: "Buat Lowongan", empty: "Kandidat dicatat pada lowongan yang berstatus Open.",
    columns: [
      { key: "title", label: "Lowongan", render: (row) => <span className="font-semibold">{row.title}</span> }, company(companyCode), { key: "department", label: "Department" }, { key: "work_location", label: "Lokasi" },
      dateColumn("open_date", "Dibuka"), { key: "close_date", label: "Ditutup", render: (row) => formatDate(row.close_date) }, { key: "candidate_count", label: "Kandidat" }, { key: "hired_count", label: "Terisi", render: (row) => <Progress done={row.hired_count} total={row.headcount} /> },
      { key: "status", label: "Status", render: pill("status") },
    ],
    heading: (row) => row.title, subheading: (row) => `${row.entity_name} · ${row.department} · ${row.work_location}`,
    info: (row) => [["Manpower Request", row.request_number], ["Employment Type", row.employment_type], ["Jumlah orang", row.headcount], ["Dibuka", formatDate(row.open_date)], ["Ditutup", formatDate(row.close_date)], ["Kandidat", row.candidate_count]],
    extra: (row) => (row.description || row.requirements) && <div className="space-y-4">{[["Deskripsi pekerjaan", row.description], ["Kualifikasi", row.requirements]].map(([label, value]) => value && <div key={label}><p className="text-xs font-semibold text-[#6b7280]">{label}</p><p className="mt-1.5 whitespace-pre-wrap text-sm leading-6">{value}</p></div>)}</div>,
  }} />;
}

/** Kandidat Hired diteruskan ke form karyawan yang sudah terisi, lalu dihubungkan. */
function HireButton({ row, notify }: { row: Row; notify: Notify }) {
  const { code: companyCode } = useCompanies();
  const [open, setOpen] = useState(false);
  const saved = async (id: number) => {
    try {
      await send("POST", `/hr/candidates/${row.id}/link-employee`, { employee_id: id });
      notify("Karyawan dibuat dan terhubung ke kandidat. Lanjutkan di menu Onboarding.");
    } catch (error) { notify(`Karyawan tersimpan, tetapi belum terhubung: ${messageOf(error)}`); }
  };
  return <><Button onClick={() => setOpen(true)}>Jadikan Karyawan</Button>
    <EmployeeFormDrawer open={open} employee={null} onClose={() => setOpen(false)} onSaved={saved} prefill={{ fullName: row.full_name, email: row.email, phone: row.phone ?? "", company: companyCode(row.entity_id), department: row.department, position: row.vacancy_title, workLocation: row.work_location, type: row.employment_type }} /></>;
}

export function useCandidateConfig(): ModuleConfig {
  const { code: companyCode } = useCompanies();
  const { canWrite } = useSession();
  return {
    resource: "candidates", title: "Candidate Database", noun: "kandidat", addLabel: "Tambah Kandidat", empty: "Buka dulu lowongannya di menu Job Vacancy.",
    hiddenActions: ["link-employee"],
    columns: [
      { key: "full_name", label: "Kandidat", render: (row) => <span><span className="block font-semibold">{row.full_name}</span><span className="text-[11px] text-[#6b7280]">{row.email}</span></span> }, { key: "vacancy_title", label: "Lowongan" }, company(companyCode),
      { key: "education", label: "Pendidikan" }, { key: "experience_years", label: "Pengalaman", render: (row) => row.experience_years == null ? "—" : `${row.experience_years} thn` }, { key: "source", label: "Sumber" }, { key: "stage", label: "Tahap", render: pill("stage") },
    ],
    heading: (row) => row.full_name, subheading: (row) => `${row.vacancy_title} · ${row.entity_name}`,
    info: (row) => [["Email", row.email], ["Telepon", row.phone], ["Pendidikan", row.education], ["Pengalaman", row.experience_years == null ? null : `${row.experience_years} tahun`], ["Sumber", row.source], ["Gaji yang diharapkan", formatMoney(row.expected_salary)], ["Karyawan", row.employee_code], ["Catatan", row.notes]],
    footer: (row, notify) => canWrite && row.stage === "Hired" && !row.employee_id && <HireButton row={row} notify={notify} />,
  };
}
export const CandidateDatabase = () => <ModulePage config={useCandidateConfig()} />;

function TaskList({ row, notify }: { row: Row; notify: Notify }) {
  const { canWrite } = useSession();
  const [busy, setBusy] = useState(false);
  const locked = !canWrite || busy || row.status !== "In Progress";
  const done = row.tasks.filter((task: Row) => task.is_done).length;
  const toggle = async (task: Row) => {
    setBusy(true);
    try { await send("POST", `/hr/onboardings/${row.id}/tasks`, { tasks: [{ task_no: task.task_no, is_done: !task.is_done }] }); } catch (error) { notify(messageOf(error)); } finally { setBusy(false); }
  };
  return <section><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold">Checklist ({done}/{row.tasks.length})</h3><span className="text-xs text-[#6b7280]">{Math.round(done / row.tasks.length * 100)}%</span></div><div className="mb-4 h-2 overflow-hidden rounded-full bg-[#e5e7eb]"><div className="h-full bg-[#10b981] transition-all" style={{ width: `${done / row.tasks.length * 100}%` }} /></div><div className="space-y-2">{row.tasks.map((task: Row) => <label key={task.task_no} className={`flex items-center gap-3 rounded-xl border p-3 ${task.is_done ? "border-[#a7f3d0] bg-[#ecfdf5]" : "border-[#e5e7eb]"}`}><input type="checkbox" className="size-4 accent-[#10b981]" disabled={locked} checked={!!task.is_done} onChange={() => toggle(task)} /><span className="flex-1"><span className="block text-sm font-semibold">{task.task_no}. {task.name}</span><span className="text-[11px] text-[#6b7280]">{task.responsible}{task.done_by_name ? ` · selesai oleh ${task.done_by_name}` : ""}</span></span></label>)}</div></section>;
}

export function Onboarding() {
  const { code: companyCode } = useCompanies();
  return <ModulePage config={{
    resource: "onboardings", title: "Onboarding", noun: "onboarding", addLabel: "Mulai Onboarding", hiddenActions: ["tasks"], empty: "Mulai onboarding untuk karyawan yang baru bergabung.",
    columns: [
      { key: "full_name", label: "Karyawan", render: person }, company(companyCode), { key: "position", label: "Position" }, dateColumn("start_date", "Mulai"), { key: "buddy_name", label: "Pendamping" },
      { key: "task_done", label: "Checklist", render: (row) => <Progress done={row.task_done} total={row.task_count} /> }, { key: "status", label: "Status", render: pill("status") },
    ],
    heading: (row) => row.full_name, subheading: identity,
    info: (row) => [["Mulai", formatDate(row.start_date)], ["Pendamping", row.buddy_name], ["Catatan", row.notes]],
    extra: (row, notify) => <TaskList row={row} notify={notify} />,
  }} />;
}

// ---------------------------------------------------------------------------
// Employee Requests, Leave
// ---------------------------------------------------------------------------

export function EmployeeRequests() {
  const { code: companyCode } = useCompanies();
  return <ModulePage config={{
    resource: "requests", title: "Employee Requests", noun: "permintaan", addLabel: "Catat Permintaan", empty: "Permintaan surat keterangan, slip gaji, pelatihan, dan lainnya dari karyawan.",
    columns: [
      { key: "request_number", label: "Nomor", render: code("request_number") }, { key: "full_name", label: "Karyawan", render: person }, company(companyCode), { key: "request_type", label: "Jenis" }, { key: "subject", label: "Perihal" },
      dateColumn("created_at", "Dicatat"), { key: "status", label: "Status", render: pill("status") },
    ].map((column) => column.key === "created_at" ? { ...column, render: (row: Row) => formatDate(row.created_at?.slice(0, 10)) } : column),
    heading: (row) => row.subject, subheading: (row) => `${row.request_number} · ${row.full_name} · ${identity(row)}`,
    info: (row) => [["Jenis", row.request_type], ["Keterangan", row.description]],
  }} />;
}

export function LeaveRequests({ tabs }: { tabs: ReactNode }) {
  const { code: companyCode } = useCompanies();
  return <ModulePage tabs={tabs} config={{
    resource: "leaves", title: "Leave Management", noun: "pengajuan cuti", addLabel: "Ajukan Cuti", empty: "Hari cuti dihitung Senin–Jumat; hari libur nasional belum dikurangkan.",
    columns: [
      { key: "leave_number", label: "Nomor", render: code("leave_number") }, { key: "full_name", label: "Karyawan", render: person }, company(companyCode), { key: "leave_type", label: "Jenis", render: (row) => labelOf(row.leave_type) },
      dateColumn("start_date", "Mulai"), dateColumn("end_date", "Sampai"), { key: "days", label: "Hari" }, { key: "status", label: "Status", render: pill("status") },
    ],
    heading: (row) => `${labelOf(row.leave_type)} · ${row.days} hari`, subheading: (row) => `${row.leave_number} · ${row.full_name} · ${identity(row)}`,
    info: (row) => [["Mulai", formatDate(row.start_date)], ["Sampai", formatDate(row.end_date)], ["Alasan", row.reason]],
  }} />;
}

// ---------------------------------------------------------------------------
// Payroll
// ---------------------------------------------------------------------------

export function Salaries({ tabs }: { tabs: ReactNode }) {
  const { code: companyCode } = useCompanies();
  return <ModulePage tabs={tabs} config={{
    resource: "salaries", title: "Payroll & Compensation", noun: "data gaji", addLabel: "Tambah Data Gaji", empty: "Payroll mengambil gaji yang berlaku pada akhir bulannya.",
    columns: [{ key: "full_name", label: "Karyawan", render: person }, company(companyCode), { key: "position", label: "Position" }, dateColumn("effective_date", "Berlaku sejak"), moneyColumn("base_salary", "Gaji pokok"), moneyColumn("fixed_allowance", "Tunjangan tetap")],
    heading: (row) => row.full_name, subheading: identity,
    info: (row) => [["Berlaku sejak", formatDate(row.effective_date)], ["Gaji pokok", formatMoney(row.base_salary)], ["Tunjangan tetap", formatMoney(row.fixed_allowance)], ["Catatan", row.notes]],
  }} />;
}

const EARNINGS: [key: string, label: string][] = [["base_salary", "Gaji pokok"], ["fixed_allowance", "Tunjangan"], ["overtime", "Lembur"], ["bonus", "Bonus"]];
const DEDUCTIONS: [key: string, label: string][] = [["bpjs_deduction", "BPJS"], ["tax_deduction", "PPh 21"], ["other_deduction", "Lainnya"]];
const total = (item: Row, keys: [string, string][]) => keys.reduce((sum, [key]) => sum + (Number(item[key]) || 0), 0);
const netOf = (item: Row) => total(item, EARNINGS) - total(item, DEDUCTIONS);

function PayrollItems({ row, notify }: { row: Row; notify: Notify }) {
  const { canWrite } = useSession();
  const [items, setItems] = useState<Row[]>(row.items);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setItems(row.items); setDirty(false); }, [row]);
  const editable = canWrite && row.status === "Draft";
  const unpaid = items.filter((item) => !Number(item.base_salary)).length;
  const save = async () => {
    setBusy(true);
    try { await send("POST", `/hr/payrolls/${row.id}/items`, { items }); notify("Rincian gaji disimpan"); } catch (error) { notify(messageOf(error)); } finally { setBusy(false); }
  };
  const exportCsv = () => saveCsv(`${row.payroll_number}.csv`, [
    ["Employee ID", "Nama", "Bank", "Nomor rekening", "Nama rekening", ...EARNINGS.map(([, label]) => label), ...DEDUCTIONS.map(([, label]) => `Potongan ${label}`), "Diterima"],
    ...items.map((item) => [item.employee_code, item.full_name, item.bank_name, item.bank_account_number ? `\t${item.bank_account_number}` : "", item.bank_account_name, ...[...EARNINGS, ...DEDUCTIONS].map(([key]) => Number(item[key])), netOf(item)]),
  ]);
  return <section>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold">Rincian ({items.length} karyawan)</h3><div className="flex gap-2"><Button variant="secondary" disabled={dirty} onClick={exportCsv}>Export CSV</Button>{editable && <Button variant="accent" disabled={!dirty || busy} onClick={save}>{busy ? "Menyimpan…" : "Simpan Rincian"}</Button>}</div></div>
    {unpaid > 0 && <div className="mb-3"><WarningBox title={`${unpaid} karyawan belum punya gaji pokok`}>Isi di tabel ini, atau di tab Data Gaji sebelum membuat payroll.</WarningBox></div>}
    <div className="overflow-x-auto rounded-2xl border border-[#e5e7eb]"><table className="w-full min-w-[1080px] text-left text-xs"><thead className="bg-[#f9fafb] text-[10px] uppercase tracking-[0.05em] text-[#6b7280]"><tr><th className="px-3 py-2.5">Karyawan</th>{[...EARNINGS, ...DEDUCTIONS].map(([key, label], index) => <th key={key} className="px-2 py-2.5">{index >= EARNINGS.length ? `− ${label}` : label}</th>)}<th className="px-3 py-2.5 text-right">Diterima</th></tr></thead><tbody>{items.map((item, index) => <tr key={item.id} className="border-t border-[#e5e7eb]"><td className="whitespace-nowrap px-3 py-2">{person(item)}</td>{[...EARNINGS, ...DEDUCTIONS].map(([key, label]) => <td key={key} className="px-2 py-2 tabular-nums">{editable ? <Input type="number" min={0} aria-label={`${label} ${item.full_name}`} className="h-9 min-w-24 px-2 text-xs" value={item[key]} onChange={(event) => { setItems(items.map((entry, position) => position === index ? { ...entry, [key]: event.target.value } : entry)); setDirty(true); }} /> : Number(item[key]).toLocaleString("id-ID")}</td>)}<td className={`whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums ${netOf(item) < 0 ? "text-[#b91c1c]" : ""}`}>{formatMoney(netOf(item))}</td></tr>)}</tbody><tfoot><tr className="border-t border-[#e5e7eb] bg-[#f9fafb] font-bold"><td className="px-3 py-3" colSpan={8}>Total diterima</td><td className="px-3 py-3 text-right tabular-nums">{formatMoney(items.reduce((sum, item) => sum + netOf(item), 0))}</td></tr></tfoot></table></div>
  </section>;
}

export function Payrolls({ tabs }: { tabs: ReactNode }) {
  const { code: companyCode } = useCompanies();
  return <ModulePage tabs={tabs} config={{
    resource: "payrolls", title: "Payroll & Compensation", noun: "payroll", addLabel: "Buat Payroll", wide: "xl", hiddenActions: ["items"], empty: "BPJS dan PPh 21 diisi manual. Pembayarannya tetap lewat Payment Request di Finance.",
    columns: [{ key: "payroll_number", label: "Nomor", render: code("payroll_number") }, company(companyCode), { key: "period", label: "Periode", render: (row) => formatMonth(row.period) }, { key: "employee_count", label: "Karyawan" }, moneyColumn("gross", "Gaji kotor"), moneyColumn("deductions", "Potongan"), moneyColumn("net", "Diterima"), { key: "status", label: "Status", render: pill("status") }],
    heading: (row) => formatMonth(row.period), subheading: (row) => `${row.payroll_number} · ${row.entity_name}`,
    info: (row) => [["Gaji kotor", formatMoney(row.gross)], ["Potongan", formatMoney(row.deductions)], ["Diterima", formatMoney(row.net)], ["Catatan", row.notes]],
    extra: (row, notify) => <PayrollItems row={row} notify={notify} />,
  }} />;
}

// ---------------------------------------------------------------------------
// Asset & Nomor Surat
// ---------------------------------------------------------------------------

export function Assets({ tabs }: { tabs: ReactNode }) {
  const { code: companyCode } = useCompanies();
  return <ModulePage tabs={tabs} config={{
    resource: "assets", title: "Asset & Nomor Surat", noun: "aset", addLabel: "Tambah Aset", empty: "Catat laptop, kendaraan, dan alat lapangan beserta pemegangnya.",
    columns: [{ key: "asset_code", label: "Kode", render: code("asset_code") }, { key: "name", label: "Nama aset" }, company(companyCode), { key: "category", label: "Kategori" }, { key: "holder_name", label: "Pemegang", render: (row) => row.holder_name ? person({ ...row, full_name: row.holder_name, employee_code: row.holder_code }) : "—" }, { key: "asset_condition", label: "Kondisi", render: pill("asset_condition") }, { key: "status", label: "Status", render: pill("status") }],
    heading: (row) => row.name, subheading: (row) => `${row.asset_code} · ${row.entity_name}`,
    info: (row) => [["Kategori", row.category], ["Nomor seri", row.serial_number], ["Kondisi", row.asset_condition], ["Tanggal beli", formatDate(row.purchase_date)], ["Harga beli", formatMoney(row.purchase_price)], ["Pemegang", row.holder_name && `${row.holder_name} (sejak ${formatDate(row.assigned_date)})`], ["Catatan", row.notes]],
  }} />;
}

export function Letters({ tabs }: { tabs: ReactNode }) {
  const { code: companyCode } = useCompanies();
  return <ModulePage tabs={tabs} config={{
    resource: "letters", title: "Asset & Nomor Surat", noun: "nomor surat", addLabel: "Ambil Nomor Surat", empty: "Nomor dibuat otomatis per company dan tahun, dan tidak pernah dipakai ulang.",
    columns: [{ key: "letter_number", label: "Nomor surat", render: code("letter_number") }, company(companyCode), { key: "letter_type", label: "Jenis", render: (row) => labelOf(row.letter_type) }, dateColumn("letter_date", "Tanggal"), { key: "subject", label: "Perihal" }, { key: "recipient", label: "Tujuan" }, { key: "status", label: "Status", render: pill("status") }],
    heading: (row) => row.letter_number, subheading: (row) => row.entity_name,
    info: (row) => [["Jenis", labelOf(row.letter_type)], ["Tanggal", formatDate(row.letter_date)], ["Perihal", row.subject], ["Tujuan", row.recipient], ["Karyawan terkait", row.full_name && `${row.full_name} (${row.employee_code})`], ["Catatan", row.notes]],
  }} />;
}

export const useCandidates = () => useApi<Row[]>("/hr/candidates");
