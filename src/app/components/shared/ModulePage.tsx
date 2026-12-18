// Halaman umum untuk modul HR: daftar, isian, detail, berkas, dan langkah statusnya.
//
// Isian, pilihan, dan langkah yang sah dibaca dari server (meta). Yang ditulis per
// menu hanya kolom tabel dan isi detailnya; lihat pages/modules.tsx.
import { ArrowUpDown, Download, FolderOpen, Paperclip, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, DateInput, Drawer, Input, PillTabs, Select, StatusPill, Textarea, Toast, WarningBox } from "../../components";
import { ApiError, fetchBlob, messageOf, saveBlob, send, useApi } from "../../lib/api";
import { DEPARTMENTS, formatDate, formatDateTime, formatMoney, labelOf, POSITIONS, WORK_LOCATIONS } from "../../lib/config";
import { useEmployees } from "../../lib/employeeStore";
import { useCompanies, useSession } from "../../store";
import type { Field as FieldDef, ModuleAction, ModuleMeta, Row } from "../../types";
import { SuggestInput } from "../employee/EmployeeDrawers";
import { EmptyState, Field, LoadState, Modal, ModuleHeader, TablePagination } from "./ModuleUI";

export type Column = { key: string; label: string; render?: (row: Row) => ReactNode };
export type ModuleConfig = {
  resource: string;
  title: string;
  /** Kata benda untuk "1–10 dari 24 …". */
  noun: string;
  addLabel: string;
  columns: Column[];
  heading: (row: Row) => string;
  subheading?: (row: Row) => ReactNode;
  info: (row: Row) => [label: string, value: ReactNode][];
  empty?: string;
  /** Langkah yang punya tombol sendiri di tempat lain. */
  hiddenActions?: string[];
  wide?: "xl";
  extra?: (row: Row, notify: (message: string) => void) => ReactNode;
  footer?: (row: Row, notify: (message: string) => void) => ReactNode;
  summary?: (rows: Row[]) => ReactNode;
};

type Values = Record<string, string>;
const SUGGESTIONS: Record<string, string[]> = { department: DEPARTMENTS, position: POSITIONS, work_location: WORK_LOCATIONS };

/** Kolom karyawan yang sama di banyak menu. */
export const person = (row: Row) => <span><span className="block font-semibold text-[#111827]">{row.full_name}</span><span className="font-mono text-[10px] text-[#9ca3af]">{row.employee_code}</span></span>;
export const pill = (key: string) => (row: Row) => row[key] ? <StatusPill status={row[key]} /> : "—";

// ---------------------------------------------------------------------------
// Isian
// ---------------------------------------------------------------------------

function RefSelect({ def, value, disabled, onChange }: { def: FieldDef; value: string; disabled: boolean; onChange: (value: string) => void }) {
  const employees = useEmployees();
  const companies = useCompanies().list;
  // Yang terpilih tetap dimuat walau statusnya sudah tidak bisa dipilih lagi.
  const path = def.table === "hr_vacancies" ? "/hr/vacancies" : def.table === "hr_manpower_requests" ? "/hr/manpower-requests" : null;
  const rows = useApi<Row[]>(path).data ?? [];
  const usable = def.table === "hr_vacancies" ? "Open" : "Approved";
  const options = def.table === "entities" ? companies.map((item) => ({ id: item.id, text: item.code }))
    : def.table === "employees" ? employees.filter((item) => item.status !== "Resigned" || String(item.dbId) === value).map((item) => ({ id: item.dbId, text: `${item.id} — ${item.fullName}` }))
      : rows.filter((item) => item.status === usable || String(item.id) === value).map((item) => ({ id: item.id, text: item.title ? `${item.title} (${item.entity_name})` : `${item.request_number} — ${item.position}` }));
  return <Select className="w-full" disabled={disabled} value={value} onChange={(event) => onChange(event.target.value)}><option value="">{def.required ? "Pilih" : "Tidak ada"}</option>{options.map((item) => <option key={item.id} value={item.id}>{item.text}</option>)}</Select>;
}

function FieldInput({ name, def, value, disabled, onChange }: { name: string; def: FieldDef; value: string; disabled: boolean; onChange: (value: string) => void }) {
  const common = { value, disabled, onChange: (event: { target: { value: string } }) => onChange(event.target.value) };
  if (def.type === "ref") return <RefSelect def={def} value={value} disabled={disabled} onChange={onChange} />;
  if (def.type === "enum") return <Select className="w-full" {...common}><option value="">{def.required ? "Pilih" : "Tidak diisi"}</option>{def.options!.map((item) => <option key={item} value={item}>{labelOf(item)}</option>)}</Select>;
  if (def.type === "date") return <DateInput {...common} />;
  if (def.type === "int" || def.type === "money") return <Input type="number" min={def.min ?? 0} step={def.type === "int" ? 1 : "any"} {...common} />;
  if (name === "period") return <Input type="month" {...common} />;
  if (def.multiline) return <Textarea maxLength={def.max} {...common} />;
  if (SUGGESTIONS[name]) return <SuggestInput options={SUGGESTIONS[name]} maxLength={def.max} {...common} />;
  return <Input maxLength={def.max} {...common} />;
}

export function FieldGrid({ fields, values, errors, locked, onChange }: { fields: Record<string, FieldDef>; values: Values; errors: Record<string, string>; locked?: boolean; onChange: (values: Values) => void }) {
  return <div className="grid gap-4 sm:grid-cols-2">{Object.entries(fields).map(([name, def]) => <div key={name} className={def.multiline ? "sm:col-span-2" : ""}>
    <Field label={`${def.label}${def.required ? " *" : ""}`} error={errors[name]} hint={locked && def.createOnly ? "Tidak dapat diubah setelah dibuat" : undefined}>
      <FieldInput name={name} def={def} value={values[name] ?? ""} disabled={!!locked && !!def.createOnly} onChange={(value) => onChange({ ...values, [name]: value })} />
    </Field>
  </div>)}</div>;
}

const startValues = (fields: Record<string, FieldDef>, from?: Row | null): Values =>
  Object.fromEntries(Object.entries(fields).map(([name, def]) => [name, String(from ? from[name] ?? "" : def.initial ?? "")]));
const errorsOf = (error: unknown): Record<string, string> => error instanceof ApiError && Object.keys(error.errors).length ? error.errors : { form: messageOf(error) };
/** Kesalahan yang tidak punya tempat di form tetap harus terbaca. */
const strayError = (errors: Record<string, string>, fields: Record<string, FieldDef>) => Object.entries(errors).find(([name]) => !fields[name] && name !== "note")?.[1];

function FormDrawer({ config, meta, open, row, onClose, onSaved }: { config: ModuleConfig; meta: ModuleMeta; open: boolean; row: Row | null; onClose: () => void; onSaved: (row: Row, message: string) => void }) {
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setValues(startValues(meta.fields, row)); setErrors({}); setFiles([]); } }, [open, row?.id]);
  const stray = strayError(errors, meta.fields);
  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const saved = row ? await send<Row>("PUT", `/hr/${config.resource}/${row.id}`, values) : await send<Row>("POST", `/hr/${config.resource}`, values);
      let message = row ? "Perubahan berhasil disimpan" : `${meta.label} berhasil ditambahkan`;
      if (files.length) {
        // Datanya sudah tersimpan; kegagalan berkas tidak boleh terbaca sebagai gagal simpan.
        try { await uploadFiles(config.resource, saved.id, files); } catch (error) { message = `Data tersimpan, tetapi berkas gagal: ${messageOf(error)}`; }
      }
      onSaved(saved, message);
    } catch (error) { setErrors(errorsOf(error)); } finally { setSaving(false); }
  };
  return <Drawer open={open} onClose={onClose} title={row ? `Edit ${meta.label}` : config.addLabel} footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Batal</Button><Button variant="accent" disabled={saving} onClick={save}>{saving ? "Menyimpan…" : "Simpan"}</Button></div>}>
    <div className="space-y-5">
      {stray && <WarningBox title="Data belum dapat disimpan">{stray}</WarningBox>}
      {open && <FieldGrid fields={meta.fields} values={values} errors={errors} locked={!!row} onChange={setValues} />}
      {meta.files && !row && <FilePicker files={files} onChange={setFiles} />}
    </div>
  </Drawer>;
}

// ---------------------------------------------------------------------------
// Berkas
// ---------------------------------------------------------------------------

const ACCEPT = ".pdf,.doc,.docx,.jpg,.jpeg,.png";
function uploadFiles(resource: string, id: number, files: File[]) {
  const body = new FormData();
  files.forEach((file) => body.append("files", file));
  return send<Row>("POST", `/hr/${resource}/${id}/files`, body);
}
function FilePicker({ files, onChange, label = "Pilih file" }: { files: File[]; onChange: (files: File[]) => void; label?: string }) {
  return <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[#d1d5db] p-4 hover:border-[#a78bfa]"><Paperclip className="size-5 shrink-0 text-[#6d28d9]" /><span className="text-xs">{files.length ? files.map((file) => file.name).join(", ") : label}<span className="mt-0.5 block text-[10px] text-[#9ca3af]">PDF, DOC, DOCX, JPG, PNG · maksimal 5 MB per file</span></span><input type="file" multiple accept={ACCEPT} className="sr-only" onChange={(event) => { onChange(Array.from(event.target.files || [])); event.target.value = ""; }} /></label>;
}

// ---------------------------------------------------------------------------
// Langkah status
// ---------------------------------------------------------------------------

export function ActionModal({ resource, row, name, action, initial, onClose, onDone }: { resource: string; row: Row; name: string; action: ModuleAction; initial?: Values; onClose: () => void; onDone: (message: string) => void }) {
  const fields = action.fields ?? {};
  const [values, setValues] = useState<Values>({ ...startValues(fields), ...initial });
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const stray = strayError(errors, fields);
  const run = async () => {
    setBusy(true);
    try {
      await send("POST", `/hr/${resource}/${row.id}/${name}`, { ...values, note });
      onDone(`${action.label} berhasil`);
      onClose();
    } catch (error) { setErrors(errorsOf(error)); setBusy(false); }
  };
  return <Modal open onClose={onClose} title={action.label} footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Kembali</Button><Button variant={action.danger ? "danger" : "accent"} disabled={busy} onClick={run}>{busy ? "Memproses…" : action.label}</Button></div>}>
    <div className="space-y-4">
      {stray && <WarningBox title="Belum dapat diproses">{stray}</WarningBox>}
      {Object.keys(fields).length > 0 && <FieldGrid fields={fields} values={values} errors={errors} onChange={setValues} />}
      {action.note && <Field label={action.note === "required" ? "Alasan *" : "Catatan"} error={errors.note}><Textarea maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} /></Field>}
      {!action.note && !Object.keys(fields).length && <p className="text-sm text-[#6b7280]">Lanjutkan langkah ini?</p>}
    </div>
  </Modal>;
}

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

export function DetailDrawer({ config, id, onClose, onEdit, notify }: { config: ModuleConfig; id: number | null; onClose: () => void; onEdit?: (row: Row) => void; notify: (message: string) => void }) {
  const session = useSession();
  const meta = session.meta!.resources[config.resource];
  const [shown, setShown] = useState<number | null>(null); // isi tetap ada selama drawer bergeser menutup
  useEffect(() => { if (id) setShown(id); }, [id]);
  const { data: row, error } = useApi<Row>(id ? `/hr/${config.resource}/${id}` : null);
  const [last, setLast] = useState<Row | null>(null);
  useEffect(() => { if (row) setLast(row); }, [row]);
  const item = row ?? (last?.id === shown ? last : null);
  const [action, setAction] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const status = item && meta.status_field ? item[meta.status_field] as string : "";
  const editable = session.canWrite && (!meta.editable || meta.editable.includes(status));
  const actions = item && session.canWrite ? Object.entries(meta.actions).filter(([name, entry]) => !config.hiddenActions?.includes(name) && entry.from.includes(status)) : [];
  const attempt = async (work: () => Promise<unknown>, message: string) => {
    try { await work(); notify(message); return true; } catch (reason) { notify(messageOf(reason)); return false; }
  };
  return <>
    <Drawer wide={config.wide ?? true} open={!!id} onClose={onClose} title={meta.label} footer={item && <div className="flex flex-wrap justify-end gap-2">
      {meta.removable && session.canWrite && <Button variant="secondary" className="mr-auto" onClick={() => setRemoving(true)}><Trash2 className="size-4" />Hapus</Button>}
      {config.footer?.(item, notify)}
      {editable && onEdit && <Button variant="secondary" onClick={() => onEdit(item)}>Edit</Button>}
      {actions.map(([name, entry]) => <Button key={name} variant={entry.danger ? "danger" : "accent"} onClick={() => setAction(name)}>{entry.label}</Button>)}
      {!session.canWrite && <Button variant="secondary" onClick={onClose}>Tutup</Button>}
    </div>}>
      {!item ? <LoadState loading={!!id && !error} error={error} /> : <div className="space-y-6">
        <div className="flex flex-col gap-4 rounded-2xl border border-[#e5e7eb] p-5 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="text-lg font-bold">{config.heading(item)}</p>{config.subheading && <p className="mt-1 text-xs text-[#6b7280]">{config.subheading(item)}</p>}</div>{status && <StatusPill status={status} />}</div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{config.info(item).map(([label, value]) => <div key={label}><p className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#9ca3af]">{label}</p><div className="mt-1 whitespace-pre-wrap text-sm font-medium">{value === 0 ? 0 : value || "—"}</div></div>)}</div>
        {config.extra?.(item, notify)}
        {meta.files && <section><h3 className="mb-3 text-sm font-bold">Berkas</h3><div className="space-y-2">
          {item.files.map((file: Row) => <div key={file.id} className="flex items-center gap-3 rounded-xl border border-[#e5e7eb] p-3"><Paperclip className="size-4 shrink-0 text-[#6d28d9]" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{file.original_name}</span><span className="text-[11px] text-[#6b7280]">{Math.max(1, Math.round(file.size_bytes / 1024)).toLocaleString("id-ID")} KB · {formatDateTime(file.created_at)}</span></span>
            <button aria-label={`Unduh ${file.original_name}`} className="rounded-lg p-2 hover:bg-[#f3f4f6]" onClick={() => attempt(async () => saveBlob(await fetchBlob(`/hr/${config.resource}/${item.id}/files/${file.id}`), file.original_name), "Berkas diunduh")}><Download className="size-4" /></button>
            {editable && <button aria-label={`Hapus ${file.original_name}`} className="rounded-lg p-2 text-[#b91c1c] hover:bg-[#fef2f2]" onClick={() => window.confirm(`Hapus ${file.original_name}?`) && attempt(() => send("DELETE", `/hr/${config.resource}/${item.id}/files/${file.id}`), "Berkas dihapus")}><Trash2 className="size-4" /></button>}</div>)}
          {!item.files.length && !session.canWrite && <p className="text-sm text-[#6b7280]">Belum ada berkas.</p>}
          {session.canWrite && <FilePicker files={[]} label="Tambah berkas" onChange={(files) => files.length && attempt(() => uploadFiles(config.resource, item.id, files), "Berkas diunggah")} />}
        </div></section>}
        <section><h3 className="mb-4 text-sm font-bold">Riwayat</h3><div className="space-y-4">{item.activities.map((entry: Row) => <div key={entry.id} className="relative border-l-2 border-[#ddd6fe] pl-5"><span className="absolute -left-[5px] top-1 size-2 rounded-full bg-[#6d28d9]" /><p className="text-sm font-semibold">{entry.action}{entry.changes?.stage && typeof entry.changes.stage === "string" ? `: ${entry.changes.stage}` : ""}</p><p className="mt-1 text-xs text-[#6b7280]">{formatDateTime(entry.created_at)} · {entry.user_name ?? "Sistem"}{entry.note ? ` · ${entry.note}` : ""}</p></div>)}</div></section>
      </div>}
    </Drawer>
    {item && action && <ActionModal resource={config.resource} row={item} name={action} action={meta.actions[action]} onClose={() => setAction(null)} onDone={notify} />}
    <Modal open={removing} onClose={() => setRemoving(false)} title={`Hapus ${meta.label}`} footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setRemoving(false)}>Kembali</Button><Button variant="danger" onClick={async () => { setRemoving(false); if (item && await attempt(() => send("DELETE", `/hr/${config.resource}/${item.id}`), `${meta.label} dihapus`)) onClose(); }}>Hapus</Button></div>}><p className="text-sm text-[#6b7280]">{item && config.heading(item)} beserta berkasnya akan dihapus dan tidak bisa dikembalikan.</p></Modal>
  </>;
}

// ---------------------------------------------------------------------------
// Daftar
// ---------------------------------------------------------------------------

/** Nilai yang diurutkan: angka sebagai angka, sisanya sebagai teks. */
function compare(a: unknown, b: unknown) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a ?? "").localeCompare(String(b ?? ""), "id", { numeric: true });
}

export default function ModulePage({ config, tabs }: { config: ModuleConfig; tabs?: ReactNode }) {
  const session = useSession();
  const companies = useCompanies();
  const meta = session.meta!.resources[config.resource];
  const { data, loading, error } = useApi<Row[]>(`/hr/${config.resource}`);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("search") ?? "");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState("Semua");
  const [sort, setSort] = useState<{ key: string; direction: 1 | -1 } | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [form, setForm] = useState<{ open: boolean; row: Row | null }>({ open: false, row: null });
  const [openId, setOpenId] = useState<number | null>(Number(params.get("open")) || null);
  const [toast, setToast] = useState({ show: false, message: "" });
  const notify = (message: string) => setToast({ show: true, message });
  useEffect(() => { if (params.size) setParams({}, { replace: true }); }, []);

  const rows = data ?? [];
  const statusField = meta.status_field;
  const statuses = useMemo(() => statusField ? [...new Set(rows.map((row) => row[statusField] as string))] : [], [rows, statusField]);
  const query = search.trim().toLowerCase();
  const matches = rows.filter((row) => (!company || companies.code(row.entity_id) === company)
    && (!query || config.columns.some((column) => String(row[column.key] ?? "").toLowerCase().includes(query)) || String(row.employee_code ?? "").toLowerCase().includes(query)));
  const filtered = matches.filter((row) => status === "Semua" || row[statusField!] === status);
  if (sort) filtered.sort((a, b) => compare(a[sort.key], b[sort.key]) * sort.direction);
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const add = () => setForm({ open: true, row: null });
  const addButton = session.canWrite && <Button variant="accent" onClick={add}><Plus className="size-4" />{config.addLabel}</Button>;

  return <div className="space-y-6">
    <ModuleHeader title={config.title} subtitle={`${rows.length} ${config.noun}`} actions={addButton} />
    {tabs}
    {error || loading ? <LoadState loading={loading} error={error} /> : !rows.length ? <EmptyState icon={<FolderOpen />} title={`Belum ada ${config.noun}.`} text={config.empty}>{session.canWrite && <Button variant="accent" className="mt-5" onClick={add}>{config.addLabel}</Button>}</EmptyState> : <>
      {config.summary?.(rows)}
      {statuses.length > 1 && <PillTabs tabs={["Semua", ...statuses].map((label) => ({ label, count: label === "Semua" ? matches.length : matches.filter((row) => row[statusField!] === label).length }))} active={status} onChange={(value) => { setStatus(value); setPage(1); }} />}
      <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"><div className="relative xl:col-span-2"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#9ca3af]" /><Input className="pl-9" placeholder="Cari data..." aria-label="Cari data" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></div><Select aria-label="Company" value={company} onChange={(event) => { setCompany(event.target.value); setPage(1); }}><option value="">Semua Company</option>{companies.list.map((item) => <option key={item.id}>{item.code}</option>)}</Select><Button variant="secondary" disabled={!search && !company && status === "Semua"} onClick={() => { setSearch(""); setCompany(""); setStatus("Semua"); setPage(1); }}>Reset</Button></div></div>
      <div className="overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white"><div className="overflow-x-auto"><table className="w-full min-w-[960px] text-left text-[13px]"><thead className="bg-[#f9fafb]"><tr>{config.columns.map((column) => <th key={column.key} className="border-b border-[#e5e7eb] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b7280]"><button className="flex items-center gap-1 text-left" onClick={() => setSort((current) => ({ key: column.key, direction: current?.key === column.key && current.direction === 1 ? -1 : 1 }))}>{column.label}<ArrowUpDown className="size-3 shrink-0" /></button></th>)}</tr></thead><tbody>{visible.map((row) => <tr key={row.id} tabIndex={0} onClick={() => setOpenId(row.id)} onKeyDown={(event) => event.key === "Enter" && setOpenId(row.id)} className="cursor-pointer border-b border-[#e5e7eb] last:border-0 hover:bg-[#f5f3ff]/50">{config.columns.map((column) => <td key={column.key} className="px-4 py-3">{column.render ? column.render(row) : row[column.key] ?? "—"}</td>)}</tr>)}</tbody></table></div>
        {!filtered.length ? <div className="py-12 text-center text-sm text-[#6b7280]">Tidak ada data yang cocok dengan filter.</div> : <TablePagination page={page} pageSize={pageSize} total={filtered.length} noun={config.noun} onPage={setPage} onPageSize={(size) => { setPageSize(size); setPage(1); }} />}</div>
    </>}
    <DetailDrawer config={config} id={openId} onClose={() => setOpenId(null)} onEdit={(row) => { setOpenId(null); setForm({ open: true, row }); }} notify={notify} />
    {session.canWrite && <FormDrawer config={config} meta={meta} open={form.open} row={form.row} onClose={() => setForm((current) => ({ ...current, open: false }))} onSaved={(row, message) => { setForm((current) => ({ ...current, open: false })); setOpenId(row.id); notify(message); }} />}
    <Toast show={toast.show} message={toast.message} onClose={() => setToast((current) => ({ ...current, show: false }))} />
  </div>;
}

/** Kolom yang sering dipakai. */
export const company = (code: (id: number) => string): Column => ({ key: "entity_name", label: "Company", render: (row) => code(row.entity_id) });
export const dateColumn = (key: string, label: string): Column => ({ key, label, render: (row) => formatDate(row[key]) });
export const moneyColumn = (key: string, label: string): Column => ({ key, label, render: (row) => <span className="tabular-nums">{formatMoney(row[key])}</span> });
