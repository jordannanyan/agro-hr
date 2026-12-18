import { AlertCircle, CheckCircle2, Download, FileSpreadsheet } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Input } from "../../components";
import { ApiError, ask, fetchBlob, messageOf, saveBlob, send } from "../../lib/api";
import type { Employee } from "../../types/employee";
import { Modal } from "../shared/ModuleUI";

type Preview = { total: number; valid: number; invalid: number; rows: { row: number; full_name: string | null; company: string | null; errors: string[] }[] };

/** Berkas diperiksa di server dengan aturan yang sama seperti form, jadi keduanya tidak bisa berbeda. */
export function ImportEmployeesModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (count: number) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setFile(null); setPreview(null); setError(""); } }, [open]);
  const body = (source: File, skip = false) => {
    const form = new FormData();
    form.append("file", source);
    if (skip) form.append("skip_invalid", "1");
    return form;
  };
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try { await work(); } catch (reason) {
      if (reason instanceof ApiError && reason.data?.rows) setPreview(reason.data);
      setError(messageOf(reason));
    } finally { setBusy(false); }
  };
  const choose = (next?: File) => {
    if (!next) return;
    setFile(next);
    setPreview(null);
    run(async () => setPreview((await ask<{ data: Preview }>("/employees/import/preview", body(next))).data));
  };
  const submit = () => run(async () => {
    const result = await send<{ created: number }>("POST", "/employees/import", body(file!, true));
    onDone(result.created);
    onClose();
  });
  return <Modal open={open} onClose={onClose} title="Import Excel" wide footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Batal</Button><Button variant="accent" disabled={busy || !preview?.valid} onClick={submit}>{busy ? "Memproses…" : `Import ${preview?.valid ?? 0} Baris Valid`}</Button></div>}>
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-dashed border-[#d1d5db] bg-[#f9fafb] p-6 text-center"><FileSpreadsheet className="mx-auto size-8 text-[#6d28d9]" /><div><p className="text-sm font-semibold">Pilih file .xlsx atau .csv</p><p className="mt-1 text-xs text-[#6b7280]">Baris divalidasi dulu. Karyawan yang sudah terdaftar tidak ditimpa.</p></div><Input type="file" accept=".xlsx,.csv" onChange={(event) => choose(event.target.files?.[0])} /><div className="flex flex-wrap justify-center gap-x-6 gap-y-2"><button onClick={() => run(async () => saveBlob(await fetchBlob("/employees/import-template?accounts=1"), "Karyawan-dari-Akun-Agro.xlsx"))} className="flex items-center gap-2 text-xs font-semibold text-[#6d28d9]"><Download className="size-4" />Template terisi dari akun agro</button><button onClick={() => run(async () => saveBlob(await fetchBlob("/employees/import-template"), "Template-Karyawan.xlsx"))} className="flex items-center gap-2 text-xs font-semibold text-[#6d28d9]"><Download className="size-4" />Template kosong</button></div></div>
      {error && <p role="alert" className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3 text-xs text-[#b91c1c]">{error}</p>}
      {preview && <div><div className="mb-2 flex gap-4 text-xs"><span className="text-[#047857]">{preview.valid} valid</span><span className="text-[#b91c1c]">{preview.invalid} error{preview.invalid > 0 && " (dilewati)"}</span></div><div className="max-h-72 overflow-auto rounded-xl border border-[#e5e7eb]"><table className="w-full text-left text-xs"><thead className="sticky top-0 bg-[#f9fafb]"><tr><th className="px-3 py-2">Baris</th><th className="px-3 py-2">Nama</th><th className="px-3 py-2">Company</th><th className="px-3 py-2">Validasi</th></tr></thead><tbody>{preview.rows.map((row) => <tr key={row.row} className="border-t border-[#e5e7eb]"><td className="px-3 py-2">{row.row}</td><td className="px-3 py-2">{row.full_name || "—"}</td><td className="px-3 py-2">{row.company || "—"}</td><td className="px-3 py-2">{row.errors.length ? <span className="flex gap-1 text-[#b91c1c]"><AlertCircle className="size-4 shrink-0" />{row.errors.join("; ")}</span> : <span className="flex gap-1 text-[#047857]"><CheckCircle2 className="size-4" />Valid</span>}</td></tr>)}</tbody></table></div></div>}
    </div>
  </Modal>;
}

export function CompleteDataModal({ open, employees, onClose, onEdit }: { open: boolean; employees: Employee[]; onClose: () => void; onEdit: (employee: Employee) => void }) {
  return <Modal open={open} onClose={onClose} title="Lengkapi Data Karyawan" footer={<div className="flex justify-end"><Button variant="secondary" onClick={onClose}>Tutup</Button></div>}><p className="mb-4 text-xs text-[#6b7280]">Pilih karyawan untuk melengkapi field yang masih kosong.</p><div className="space-y-2">{employees.map((employee) => <button key={employee.id} onClick={() => { onClose(); onEdit(employee); }} className="w-full rounded-xl border border-[#e5e7eb] p-3 text-left hover:border-[#ddd6fe] hover:bg-[#f5f3ff]"><div className="flex justify-between gap-3"><span><span className="block text-sm font-semibold">{employee.fullName}</span><span className="font-mono text-[11px] text-[#6b7280]">{employee.id}</span></span><span className="text-right text-[10px] text-[#b45309]">{employee.incomplete.length} field</span></div><p className="mt-2 text-[11px] text-[#6b7280]">{employee.incomplete.join(", ")}</p></button>)}</div></Modal>;
}
