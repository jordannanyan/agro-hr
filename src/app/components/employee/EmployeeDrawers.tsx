import { BriefcaseBusiness, CalendarDays, Camera, Download, FileText, Landmark, MapPin } from "lucide-react";
import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button, DateInput, Drawer, Input, Select, StatusPill, Textarea, WarningBox } from "../../components";
import { DEPARTMENTS, EMPLOYMENT_STATUSES, EMPLOYMENT_TYPES, POSITIONS, WORK_LOCATIONS, formatDate, mergedOptions, today, yearsOfService } from "../../lib/config";
import { useApi } from "../../lib/api";
import { formErrors, saveEmployee, useEmployeeHistory, useEmployees, useLoginAccounts } from "../../lib/employeeStore";
import { useOffboardingCases } from "../../lib/offboardingStore";
import { useCompanies } from "../../store";
import type { Row } from "../../types";
import type { Employee, EmployeeForm } from "../../types/employee";
import { EmployeePhoto, Field } from "../shared/ModuleUI";

const emptyEmployee: EmployeeForm = {
  fullName: "", gender: "", pob: "", dob: "", phone: "", email: "", companyEmail: "", address: "",
  emergencyContact: { name: "", relationship: "", phone: "" }, company: "", department: "",
  position: "", workLocation: "", joinDate: "", type: "", status: "", supervisor: "", userId: null,
  probationStart: "", probationEnd: "", contractStart: "", contractEnd: "", bank: { bankName: "", accountNumber: "", accountName: "" },
};

/** Daftar saran; nilai di luar daftar tetap boleh diketik. */
export function SuggestInput({ options, ...props }: InputHTMLAttributes<HTMLInputElement> & { options: string[] }) {
  const id = useId();
  return <><Input list={id} {...props} /><datalist id={id}>{options.map((item) => <option key={item} value={item} />)}</datalist></>;
}

export function EmployeeFormDrawer({ open, employee, prefill, onClose, onSaved }: { open: boolean; employee: Employee | null; prefill?: Partial<EmployeeForm>; onClose: () => void; onSaved: (id: number, photoError: string) => void }) {
  const employees = useEmployees();
  const [form, setForm] = useState(emptyEmployee);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [effectiveDate, setEffectiveDate] = useState("");
  const [changeReason, setChangeReason] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const companies = useCompanies().list;
  const { accounts, error: accountError } = useLoginAccounts(open, employee?.dbId);
  const set = (key: keyof typeof form, value: unknown) => setForm((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    if (!open) return;
    setForm(employee ? { ...employee } : { ...emptyEmployee, ...prefill });
    setPhoto(null);
    setErrors({});
    setEffectiveDate("");
    setChangeReason("");
    // Hanya saat dibuka: daftar yang memuat ulang di belakang tidak boleh menghapus isian.
  }, [open, employee?.dbId]);
  useEffect(() => {
    if (!photo) return setPreview("");
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const changedKeys = employee ? (["department", "position", "status"] as const).filter((key) => form[key] !== employee[key]) : [];
  const validate = () => {
    const next: Record<string, string> = {};
    if (form.fullName.trim().length < 3) next.fullName = "Full Name minimal 3 karakter";
    if (!form.gender) next.gender = "Gender wajib dipilih";
    if (!form.dob) next.dob = "Date of Birth wajib diisi";
    else if (form.dob > today()) next.dob = "Tanggal lahir tidak boleh di masa depan";
    else if (form.dob < "1940-01-01") next.dob = "Tanggal lahir tidak boleh sebelum 1940";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = "Personal Email tidak valid";
    if (form.phone && !/^(?:\+62|62|0)8\d{7,12}$/.test(form.phone.replace(/[\s-]/g, ""))) next.phone = "Gunakan format nomor Indonesia, contoh 081234567890";
    ["company", "department", "position", "workLocation", "joinDate", "type", "status"].forEach((key) => { if (!form[key as keyof typeof form]) next[key] = "Wajib diisi"; });
    if (form.status === "Probation") {
      if (!form.probationStart) next.probationStart = "Probation Start wajib diisi";
      if (!form.probationEnd) next.probationEnd = "Probation End wajib diisi";
      if (form.probationStart && form.probationEnd && form.probationEnd <= form.probationStart) next.probationEnd = "Tanggal akhir harus setelah tanggal mulai";
    }
    if (form.status === "Contract" || form.status === "Intern") {
      if (!form.contractStart) next.contractStart = "Contract Start wajib diisi";
      if (!form.contractEnd) next.contractEnd = "Contract End wajib diisi";
      if (form.contractStart && form.contractEnd && form.contractEnd <= form.contractStart) next.contractEnd = "Tanggal akhir harus setelah tanggal mulai";
    }
    if (changedKeys.length && !effectiveDate) next.effectiveDate = "Effective Date wajib diisi";
    if (changedKeys.length && changeReason.trim().length < 5) next.changeReason = "Reason for Change minimal 5 karakter";
    setErrors(next);
    return !Object.keys(next).length;
  };
  const save = async () => {
    if (saving || !validate()) return;
    setSaving(true);
    try {
      const { id, photoError } = await saveEmployee(form, {
        employee, entityId: companies.find((company) => company.code === form.company)?.id, employees, photo, effectiveDate, changeReason,
      });
      onSaved(id, photoError);
      onClose();
    } catch (error) { setErrors(formErrors(error)); } finally { setSaving(false); }
  };
  const chooseAccount = (id: string) => {
    const account = accounts.find((item) => String(item.id) === id);
    // Hanya mengisi yang masih kosong, supaya isian yang sudah diketik tidak tertimpa.
    setForm((current) => ({
      ...current, userId: account?.id ?? null,
      fullName: current.fullName || account?.name || "", position: current.position || account?.position || "",
      companyEmail: current.companyEmail || account?.email || "", company: current.company || account?.company || "",
    }));
  };
  const uploadPhoto = (file?: File) => {
    if (!file) return;
    const error = file.size > 3 * 1024 * 1024 ? "Ukuran foto maksimal 3 MB" : "";
    setErrors((current) => ({ ...current, photo: error }));
    if (!error) setPhoto(file);
  };
  const supervisors = employees.filter((entry) => entry.company === form.company && entry.id !== employee?.id && entry.status !== "Resigned");
  const options = {
    departments: mergedOptions(DEPARTMENTS, employees, "department"),
    positions: mergedOptions(POSITIONS, employees, "position"),
    locations: mergedOptions(WORK_LOCATIONS, employees, "workLocation"),
  };

  return (
    <Drawer open={open} onClose={onClose} title={employee ? "Edit Employee" : "Add New Employee"} footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Batal</Button><Button variant="accent" disabled={saving} onClick={save}>{saving ? "Menyimpan…" : employee ? "Simpan Perubahan" : "Simpan Karyawan"}</Button></div>}>
      <div className="space-y-7">
        {errors.form && <WarningBox title="Data belum dapat disimpan">{errors.form}</WarningBox>}
        <section className="rounded-xl bg-[#f5f3ff] p-4"><Field label="Akun Login" error={errors.userId || accountError} hint={employee ? "Akun agro milik karyawan ini. Satu akun hanya untuk satu karyawan." : "Pilih akun agro untuk mengisi nama, company, dan position. Kosongkan bila karyawan tidak punya akun."}><Select className="w-full" value={form.userId ?? ""} onChange={(event) => chooseAccount(event.target.value)}><option value="">Tidak punya akun</option>{accounts.map((item) => <option key={item.id} value={item.id}>{[`${item.name} (${item.username})`, item.company].filter(Boolean).join(" · ")}</option>)}</Select></Field></section>
        <section><h3 className="mb-4 text-sm font-bold">Personal Information</h3>
          <div className="mb-4 flex items-center gap-4">
            <div className="flex size-16 items-center justify-center overflow-hidden rounded-full bg-[#f3f4f6]">{preview ? <img src={preview} alt="" className="size-full object-cover" /> : employee?.photoFileId ? <EmployeePhoto employee={employee} className="size-16 text-base" /> : <Camera className="size-5 text-[#9ca3af]" />}</div>
            <Field label="Photo" error={errors.photo} hint="JPG/PNG, maksimal 3 MB"><Input type="file" accept=".jpg,.jpeg,.png" onChange={(event) => uploadPhoto(event.target.files?.[0])} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Employee ID" hint="Dibuat otomatis saat disimpan"><Input value={employee?.id ?? "Auto-generated"} disabled /></Field>
            <Field label="Full Name *" error={errors.fullName}><Input value={form.fullName} onChange={(event) => set("fullName", event.target.value)} /></Field>
            <Field label="Gender *" error={errors.gender}><Select className="w-full" value={form.gender} onChange={(event) => set("gender", event.target.value)}><option value="">Pilih gender</option><option>Male</option><option>Female</option></Select></Field>
            <Field label="Place of Birth"><Input value={form.pob} onChange={(event) => set("pob", event.target.value)} /></Field>
            <Field label="Date of Birth *" error={errors.dob}><DateInput value={form.dob} onChange={(event) => set("dob", event.target.value)} /></Field>
            <Field label="Phone" error={errors.phone}><Input value={form.phone} onChange={(event) => set("phone", event.target.value)} placeholder="081234567890" /></Field>
            <Field label="Personal Email *" error={errors.email}><Input type="email" value={form.email} onChange={(event) => set("email", event.target.value)} /></Field>
            <Field label="Company Email"><Input type="email" value={form.companyEmail} onChange={(event) => set("companyEmail", event.target.value)} /></Field>
            <div className="sm:col-span-2"><Field label="Address"><Textarea value={form.address} onChange={(event) => set("address", event.target.value)} /></Field></div>
            <Field label="Emergency Contact Name"><Input value={form.emergencyContact.name} onChange={(event) => set("emergencyContact", { ...form.emergencyContact, name: event.target.value })} /></Field>
            <Field label="Relationship"><Input value={form.emergencyContact.relationship} onChange={(event) => set("emergencyContact", { ...form.emergencyContact, relationship: event.target.value })} /></Field>
            <Field label="Emergency Phone"><Input value={form.emergencyContact.phone} onChange={(event) => set("emergencyContact", { ...form.emergencyContact, phone: event.target.value })} /></Field>
          </div>
        </section>
        <section><h3 className="mb-4 border-t border-[#e5e7eb] pt-6 text-sm font-bold">Company & Position</h3><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company *" error={errors.company} hint={employee ? "Company tidak dapat diubah setelah dibuat" : undefined}><Select disabled={!!employee} className="w-full" value={form.company} onChange={(event) => { set("company", event.target.value); set("supervisor", ""); }}><option value="">Pilih company</option>{companies.map((item) => <option key={item.id} value={item.code}>{item.code}</option>)}</Select></Field>
          <Field label="Work Location *" error={errors.workLocation}><SuggestInput options={options.locations} placeholder="Pilih atau ketik lokasi" value={form.workLocation} onChange={(event) => set("workLocation", event.target.value)} /></Field>
          <Field label="Department *" error={errors.department}><SuggestInput options={options.departments} placeholder="Pilih atau ketik department" value={form.department} onChange={(event) => set("department", event.target.value)} /></Field>
          <Field label="Position *" error={errors.position}><SuggestInput options={options.positions} placeholder="Pilih atau ketik position" value={form.position} onChange={(event) => set("position", event.target.value)} /></Field>
        </div></section>
        <section><h3 className="mb-4 border-t border-[#e5e7eb] pt-6 text-sm font-bold">Employment Information</h3><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Join Date *" error={errors.joinDate}><DateInput value={form.joinDate} onChange={(event) => set("joinDate", event.target.value)} /></Field>
          <Field label="Employment Type *" error={errors.type}><Select className="w-full" value={form.type} onChange={(event) => set("type", event.target.value)}><option value="">Pilih type</option>{EMPLOYMENT_TYPES.map((item) => <option key={item}>{item}</option>)}</Select></Field>
          <Field label="Employment Status *" error={errors.status} hint="Status Resigned hanya dapat ditetapkan melalui Offboarding"><Select className="w-full" value={form.status} onChange={(event) => set("status", event.target.value)}><option value="">Pilih status</option>{EMPLOYMENT_STATUSES.filter((item) => item !== "Resigned" || employee?.status === "Resigned").map((item) => <option key={item} disabled={item === "Resigned"}>{item}</option>)}</Select></Field>
          <Field label="Supervisor"><Select className="w-full" value={form.supervisor} onChange={(event) => set("supervisor", event.target.value)}><option value="">Tidak ada</option>{supervisors.map((entry) => <option key={entry.id} value={entry.id}>{entry.id} — {entry.fullName}</option>)}</Select></Field>
          {form.status === "Probation" && <><Field label="Probation Start *" error={errors.probationStart}><DateInput value={form.probationStart} onChange={(event) => set("probationStart", event.target.value)} /></Field><Field label="Probation End *" error={errors.probationEnd}><DateInput value={form.probationEnd} onChange={(event) => set("probationEnd", event.target.value)} /></Field></>}
          {(form.status === "Contract" || form.status === "Intern") && <><Field label="Contract Start *" error={errors.contractStart}><DateInput value={form.contractStart} onChange={(event) => set("contractStart", event.target.value)} /></Field><Field label="Contract End *" error={errors.contractEnd}><DateInput value={form.contractEnd} onChange={(event) => set("contractEnd", event.target.value)} /></Field></>}
          {employee?.status === "Resigned" && <Field label="Resignation Date"><DateInput value={employee.resignDate} disabled /></Field>}
        </div></section>
        <section><h3 className="mb-4 border-t border-[#e5e7eb] pt-6 text-sm font-bold">Bank Account</h3><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bank"><Input value={form.bank.bankName} onChange={(event) => set("bank", { ...form.bank, bankName: event.target.value })} /></Field>
          <Field label="Account Number"><Input value={form.bank.accountNumber} onChange={(event) => set("bank", { ...form.bank, accountNumber: event.target.value })} /></Field>
          <Field label="Account Name"><Input value={form.bank.accountName} onChange={(event) => set("bank", { ...form.bank, accountName: event.target.value })} /></Field>
        </div></section>
        {changedKeys.length > 0 && <WarningBox title="Catat perubahan data"><div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="Effective Date *" error={errors.effectiveDate}><DateInput value={effectiveDate} onChange={(event) => setEffectiveDate(event.target.value)} /></Field><Field label="Reason for Change *" error={errors.changeReason}><Input value={changeReason} onChange={(event) => setChangeReason(event.target.value)} /></Field></div></WarningBox>}
      </div>
    </Drawer>
  );
}

const tabs = ["Overview", "Personal", "Employment", "Bank", "Documents", "History", "Offboarding"];
function Detail({ label, value }: { label: string; value: ReactNode }) { return <div><p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#9ca3af]">{label}</p><div className="mt-1.5 text-sm font-medium text-[#374151]">{value || "—"}</div></div>; }

export function EmployeeProfileDrawer({ employee, open, onClose, onEdit, readOnly = false }: { employee: Employee | null; open: boolean; onClose: () => void; onEdit: (employee: Employee) => void; readOnly?: boolean }) {
  const [tab, setTab] = useState("Overview");
  const employees = useEmployees();
  const cases = useOffboardingCases();
  const { history, error: historyError } = useEmployeeHistory(open ? employee : null);
  const documents = useApi<Row[]>(open && employee ? `/hr/documents?employee_id=${employee.dbId}` : null);
  useEffect(() => { if (open) setTab("Overview"); }, [open, employee?.id]);
  if (!employee) return null;
  const supervisor = employees.find((entry) => entry.id === employee.supervisor);
  const ownCases = cases.filter((item) => item.employeeId === employee.id);
  const completed = employee.incomplete.length === 0;
  const detailGrid = "grid gap-5 sm:grid-cols-2 lg:grid-cols-3";
  return (
    <Drawer wide open={open} onClose={onClose} title="Employee Profile" footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Tutup</Button>{!readOnly && <Button variant="accent" onClick={() => onEdit(employee)}>Edit</Button>}</div>}>
      <div className="flex flex-col items-start gap-4 border-b border-[#e5e7eb] pb-6 sm:flex-row sm:items-center">
        <EmployeePhoto employee={employee} className="size-20 text-2xl" />
        <div className="min-w-0 flex-1"><h2 className="text-xl font-bold">{employee.fullName}</h2><p className="mt-1 text-sm text-[#6b7280]"><span className="font-mono">{employee.id}</span> · {employee.company} · {employee.position}</p></div><StatusPill status={employee.status} />
      </div>
      <div className="my-5 flex gap-1 overflow-x-auto border-b border-[#e5e7eb]">{tabs.map((item) => <button key={item} onClick={() => setTab(item)} className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold ${tab === item ? "border-[#6d28d9] text-[#6d28d9]" : "border-transparent text-[#6b7280]"}`}>{item}</button>)}</div>
      {tab === "Overview" && <div className="space-y-6"><div className={detailGrid}><Detail label="Department" value={employee.department} /><Detail label="Position" value={employee.position} /><Detail label="Work Location" value={<span className="flex items-center gap-1.5"><MapPin className="size-4" />{employee.workLocation}</span>} /><Detail label="Status" value={employee.status} /><Detail label="Join Date" value={formatDate(employee.joinDate)} /><Detail label="Years of Service" value={yearsOfService(employee.joinDate, employee.resignDate)} /></div><div className="rounded-2xl border border-[#e5e7eb] p-4"><h3 className="text-sm font-bold">Kelengkapan</h3><div className="mt-4 grid gap-4 sm:grid-cols-3"><Detail label="Documents Uploaded" value={documents.data ? `${documents.data.length} dokumen` : "…"} /><Detail label="Bank Account" value={employee.bank.accountNumber ? "Ya" : "Belum"} /><Detail label="Company Email" value={employee.companyEmail ? "Ya" : "Belum"} /></div></div>{!completed && <WarningBox title="Data belum lengkap">{employee.incomplete.join(", ")}</WarningBox>}</div>}
      {tab === "Personal" && <div className={detailGrid}><Detail label="Full Name" value={employee.fullName} /><Detail label="Gender" value={employee.gender} /><Detail label="Place of Birth" value={employee.pob} /><Detail label="Date of Birth" value={formatDate(employee.dob)} /><Detail label="Phone" value={employee.phone} /><Detail label="Personal Email" value={employee.email} /><Detail label="Company Email" value={employee.companyEmail} /><Detail label="Address" value={employee.address} /><Detail label="Emergency Contact" value={`${employee.emergencyContact.name || "—"} · ${employee.emergencyContact.relationship || "—"} · ${employee.emergencyContact.phone || "—"}`} /></div>}
      {tab === "Employment" && <div className={detailGrid}><Detail label="Company" value={employee.company} /><Detail label="Employment Type" value={employee.type} /><Detail label="Employment Status" value={employee.status} /><Detail label="Supervisor" value={supervisor ? `${supervisor.fullName} (${supervisor.id})` : "—"} /><Detail label="Probation Period" value={employee.probationStart ? `${formatDate(employee.probationStart)} – ${formatDate(employee.probationEnd)}` : "—"} /><Detail label="Contract Period" value={employee.contractStart ? `${formatDate(employee.contractStart)} – ${formatDate(employee.contractEnd)}` : "—"} /><Detail label="Resign Date" value={formatDate(employee.resignDate)} /><Detail label="Akun Login" value={employee.userLabel || "Belum dihubungkan"} /></div>}
      {tab === "Bank" && (employee.bank.accountNumber ? <div className={detailGrid}><Detail label="Bank" value={employee.bank.bankName} /><Detail label="Account Number" value={<span className="font-mono">{employee.bank.accountNumber}</span>} /><Detail label="Account Name" value={employee.bank.accountName} /></div> : <Empty icon={<Landmark />} text="Rekening belum diisi. Tambahkan lewat tombol Edit." />)}
      {tab === "Documents" && (documents.error ? <Empty icon={<FileText />} text={documents.error} /> : documents.data?.length ? <div className="space-y-2">{documents.data.map((item) => <DocumentLine key={item.id} item={item} />)}</div> : <Empty icon={<FileText />} text={documents.loading ? "Memuat dokumen…" : "Belum ada dokumen. Tambahkan di menu Document Management."} />)}
      {tab === "History" && (history.length ? <div className="space-y-4">{history.map((item) => <div key={item.id} className="relative border-l-2 border-[#ddd6fe] pl-5"><span className="absolute -left-[5px] top-1 size-2 rounded-full bg-[#6d28d9]" /><p className="text-sm font-semibold capitalize">Perubahan {item.type}: {item.from || "—"} → {item.to}</p><p className="mt-1 text-xs text-[#6b7280]">{formatDate(item.effectiveDate)} · {item.reason} · {item.changedBy}</p></div>)}</div> : <Empty icon={<CalendarDays />} text={historyError || "Belum ada riwayat perubahan."} />)}
      {tab === "Offboarding" && (ownCases.length ? <div className="space-y-3">{ownCases.map((item) => <div key={item.id} className="rounded-xl border border-[#e5e7eb] p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-mono text-xs font-semibold">{item.id}</p><p className="mt-1 text-sm font-semibold">{item.path} · Last Working Date {formatDate(item.lastWorkingDate)}</p><p className="mt-1 text-xs text-[#6b7280]">{item.reason}</p></div><StatusPill status={item.status} /></div><p className="mt-3 text-xs text-[#6b7280]">Checklist {item.taskDone}/{item.taskCount || 7}</p></div>)}</div> : <Empty icon={<BriefcaseBusiness />} text="Tidak ada proses resign atau offboarding untuk karyawan ini." />)}
    </Drawer>
  );
}

function Empty({ icon, text }: { icon: ReactNode; text: string }) { return <div className="flex min-h-52 flex-col items-center justify-center text-center text-[#6b7280]"><span className="mb-3 [&>svg]:size-6">{icon}</span><p className="text-sm">{text}</p></div>; }

function DocumentLine({ item }: { item: Row }) {
  return <Link to={`/contract-documents/document-management?open=${item.id}`} className="flex items-center gap-3 rounded-xl border border-[#e5e7eb] p-3 hover:border-[#ddd6fe] hover:bg-[#f5f3ff]"><FileText className="size-4 shrink-0 text-[#6d28d9]" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="text-[11px] text-[#6b7280]">{item.document_type}{item.expires_date ? ` · berlaku sampai ${formatDate(item.expires_date)}` : ""}</span></span>{item.file_count > 0 && <span className="flex items-center gap-1 text-[11px] text-[#6b7280]"><Download className="size-3.5" />{item.file_count}</span>}</Link>;
}
