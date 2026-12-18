import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, UserRound, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button, Select, StatusPill } from "../../components";
import { photoUrl } from "../../lib/employeeStore";
import type { Employee } from "../../types/employee";

export { StatusPill };

export function ModuleHeader({ title, subtitle, note, actions }: { title: string; subtitle: string; note?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#111827]">{title}</h1>
        <p className="mt-1.5 text-sm text-[#6b7280]">{subtitle}</p>
        {note && <p className="mt-1 text-[11px] text-[#9ca3af]">{note}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return <label className="flex flex-col gap-1.5"><span className="text-xs font-semibold text-[#374151]">{label}</span>{children}{hint && <span className="text-[10px] leading-4 text-[#9ca3af]">{hint}</span>}{error && <span className="text-[11px] text-[#b91c1c]">{error}</span>}</label>;
}

export function Modal({ open, onClose, title, children, footer, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  if (!open) return null;
  // Drawer memakai transform, sehingga `fixed` di dalamnya tidak menutupi layar.
  return createPortal(<div className="fixed inset-0 z-[70] flex items-center justify-center p-4"><div className="absolute inset-0 bg-[#111827]/40" onClick={onClose} /><div role="dialog" aria-modal="true" aria-label={title} className={`relative flex max-h-[90vh] w-full ${wide ? "max-w-4xl" : "max-w-xl"} flex-col overflow-hidden rounded-2xl bg-white shadow-2xl`}><div className="flex items-center justify-between border-b border-[#e5e7eb] px-5 py-4"><h2 className="text-base font-bold">{title}</h2><button onClick={onClose} aria-label="Tutup"><X className="size-5" /></button></div><div className="overflow-y-auto p-5">{children}</div>{footer && <div className="border-t border-[#e5e7eb] p-4">{footer}</div>}</div></div>, document.body);
}

export function EmptyState({ icon, title, text, children }: { icon: ReactNode; title: string; text?: string; children?: ReactNode }) {
  return <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-[#e5e7eb] bg-white px-6 text-center"><span className="mb-4 flex size-12 items-center justify-center rounded-full bg-[#f5f3ff] text-[#6d28d9] [&>svg]:size-5">{icon}</span><p className="text-sm font-bold">{title}</p>{text && <p className="mt-1 text-xs text-[#6b7280]">{text}</p>}{children}</div>;
}

/** Memuat dan gagal memuat harus terlihat beda dari "belum ada data". */
export function LoadState({ loading, error }: { loading: boolean; error: string }) {
  if (error) return <div role="alert" className="rounded-2xl border border-[#fecaca] bg-[#fef2f2] px-6 py-10 text-center text-sm text-[#b91c1c]">{error}</div>;
  if (loading) return <div className="rounded-2xl border border-[#e5e7eb] bg-white px-6 py-16 text-center text-sm text-[#9ca3af]">Memuat data…</div>;
  return null;
}

export const initialsOf = (name: string) => name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

export function EmployeePhoto({ employee, className = "size-9 text-[11px]" }: { employee: Employee; className?: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let current = true;
    setUrl("");
    if (employee.photoFileId) photoUrl(employee).then((value) => { if (current) setUrl(value); }, () => undefined);
    return () => { current = false; };
  }, [employee.photoFileId]);
  if (url) return <img src={url} alt="" className={`${className} shrink-0 rounded-full object-cover`} />;
  return <span className={`${className} flex shrink-0 items-center justify-center rounded-full bg-[#f5f3ff] font-bold text-[#6d28d9]`}>{initialsOf(employee.fullName) || <UserRound className="size-4" />}</span>;
}

export function EmployeeCell({ employee, incomplete = false }: { employee: Employee; incomplete?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <EmployeePhoto employee={employee} />
      <span className="min-w-0"><span className="block truncate font-semibold text-[#111827]">{employee.fullName}</span>{incomplete && employee.incomplete.length > 0 && <span className="text-[10px] font-medium text-[#b45309]">data belum lengkap</span>}</span>
    </div>
  );
}

export function TablePagination({
  page, pageSize, total, noun, onPage, onPageSize,
}: {
  page: number; pageSize: number; total: number; noun: string; onPage: (page: number) => void; onPageSize: (size: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pages);
  const start = total ? (safePage - 1) * pageSize + 1 : 0;
  const end = Math.min(safePage * pageSize, total);
  const visible = Array.from(new Set([1, safePage - 1, safePage, safePage + 1, pages])).filter((number) => number > 0 && number <= pages);
  return (
    <div className="flex flex-col gap-3 border-t border-[#e5e7eb] px-4 py-3 text-xs text-[#6b7280] sm:flex-row sm:items-center sm:justify-between">
      <span>{start}–{end} dari {total} {noun}</span>
      <div className="flex flex-wrap items-center gap-2">
        <span>Baris</span>
        <Select value={pageSize} onChange={(event) => onPageSize(Number(event.target.value))} className="h-8">
          {[10, 20, 50].map((size) => <option key={size}>{size}</option>)}
        </Select>
        <Button variant="secondary" size="icon" aria-label="Halaman pertama" disabled={safePage === 1} onClick={() => onPage(1)}><ChevronsLeft className="size-4" /></Button>
        <Button variant="secondary" size="icon" aria-label="Halaman sebelumnya" disabled={safePage === 1} onClick={() => onPage(safePage - 1)}><ChevronLeft className="size-4" /></Button>
        {visible.map((number, index) => <span key={number} className="contents">{index > 0 && number - visible[index - 1] > 1 && <span>…</span>}<button onClick={() => onPage(number)} className={`size-8 rounded-full font-semibold ${number === safePage ? "bg-[#f5f3ff] text-[#6d28d9]" : "hover:bg-[#f3f4f6]"}`}>{number}</button></span>)}
        <Button variant="secondary" size="icon" aria-label="Halaman berikutnya" disabled={safePage === pages} onClick={() => onPage(safePage + 1)}><ChevronRight className="size-4" /></Button>
        <Button variant="secondary" size="icon" aria-label="Halaman terakhir" disabled={safePage === pages} onClick={() => onPage(pages)}><ChevronsRight className="size-4" /></Button>
      </div>
    </div>
  );
}

export function AccessDenied({ role }: { role: string }) {
  return <div className="rounded-2xl border border-[#e5e7eb] bg-white px-6 py-16 text-center"><div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-[#fef2f2] text-[#b91c1c]">!</div><h2 className="text-base font-bold">Akses ditolak</h2><p className="mt-2 text-sm text-[#6b7280]">Peran <strong>{role}</strong> tidak memiliki akses ke HR Hub.</p></div>;
}
