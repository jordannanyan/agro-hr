import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Search,
  UploadCloud,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { get, send } from "./lib/api";
import { formatDateTime } from "./lib/config";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-bold tracking-[-0.02em] text-[#111827]">{title}</h1>
        <p className="mt-1 text-xs leading-5 text-[#6b7280]">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string | number;
  detail?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-[14px] border border-[#e5e7eb] bg-white p-5">
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium text-[#6b7280]">{label}</p>
        {icon}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
      {detail && <p className="mt-1 text-xs text-[#6b7280]">{detail}</p>}
    </div>
  );
}

export function PillTabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { label: string; count?: number }[];
  active: string;
  onChange: (tab: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <button
          key={tab.label}
          onClick={() => onChange(tab.label)}
          className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
            active === tab.label
              ? "border-[#ddd6fe] bg-[#f5f3ff] text-[#6d28d9]"
              : "border-[#e5e7eb] bg-white text-[#4b5563] hover:bg-[#f9fafb]"
          }`}
        >
          {tab.label}
          {tab.count !== undefined && <span className="ml-1.5 opacity-70">{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function FilterBar({ children }: { children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[#e5e7eb] bg-white p-4 sm:flex-row sm:items-center">
      <div className="relative min-w-0 flex-1">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#9ca3af]" />
        <Input className="pl-9" placeholder="Cari data..." aria-label="Cari data" />
      </div>
      {children}
    </div>
  );
}

export type TableColumn<T> = {
  key: keyof T;
  label: string;
  sortable?: boolean;
  render?: (item: T) => ReactNode;
};

export function DataTable<T extends { id: string | number }>({
  columns,
  data,
  emptyMessage = "Belum ada data untuk ditampilkan.",
}: {
  columns: TableColumn<T>[];
  data: T[];
  emptyMessage?: string;
}) {
  const [sort, setSort] = useState<{ key: keyof T; direction: "asc" | "desc" } | null>(null);
  const sorted = [...data].sort((a, b) => {
    if (!sort) return 0;
    return String(a[sort.key]).localeCompare(String(b[sort.key])) * (sort.direction === "asc" ? 1 : -1);
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[#e5e7eb] bg-[#f9fafb]">
              {columns.map((column) => (
                <th key={String(column.key)} className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b7280]">
                  <button
                    className="flex items-center gap-1"
                    disabled={!column.sortable}
                    onClick={() =>
                      setSort((previous) => ({
                        key: column.key,
                        direction: previous?.key === column.key && previous.direction === "asc" ? "desc" : "asc",
                      }))
                    }
                  >
                    {column.label}
                    {column.sortable && <ChevronsUpDown className="size-3.5" />}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((item) => (
              <tr key={item.id} className="border-b border-[#e5e7eb] last:border-0 hover:bg-[#fafafa]">
                {columns.map((column) => (
                  <td key={String(column.key)} className="px-4 py-3.5">
                    {column.render ? column.render(item) : String(item[column.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!data.length && <div className="px-5 py-14 text-center text-sm text-[#6b7280]">{emptyMessage}</div>}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  return (
    <div className="flex items-center justify-between text-xs text-[#6b7280]">
      <span>Halaman {page} dari {totalPages}</span>
      <div className="flex gap-2">
        <Button variant="secondary" size="icon" disabled={page === 1} onClick={() => onChange(page - 1)}><ChevronLeft className="size-4" /></Button>
        <Button variant="secondary" size="icon" disabled={page === totalPages} onClick={() => onChange(page + 1)}><ChevronRight className="size-4" /></Button>
      </div>
    </div>
  );
}

const statusStyles: Record<string, string> = {
  Approved: "bg-[#ecfdf5] text-[#047857]",
  Pending: "bg-[#fffbeb] text-[#92400e]",
  Probation: "bg-[#fffbeb] text-[#92400e]",
  Contract: "bg-[#eff6ff] text-[#1d4ed8]",
  Permanent: "bg-[#ecfdf5] text-[#047857]",
  Intern: "bg-[#f5f3ff] text-[#6d28d9]",
  Resigned: "bg-[#f3f4f6] text-[#4b5563]",
  "Contract Expired": "bg-[#fef2f2] text-[#b91c1c]",
  "Pending Review": "bg-[#fffbeb] text-[#92400e]",
  Rejected: "bg-[#fef2f2] text-[#b91c1c]",
  "In Progress": "bg-[#eff6ff] text-[#1d4ed8]",
  Cancelled: "bg-[#f3f4f6] text-[#4b5563]",
  Completed: "bg-[#ecfdf5] text-[#047857]",
  Open: "bg-[#ecfdf5] text-[#047857]",
  Final: "bg-[#ecfdf5] text-[#047857]",
  Active: "bg-[#ecfdf5] text-[#047857]",
  Available: "bg-[#ecfdf5] text-[#047857]",
  Hired: "bg-[#ecfdf5] text-[#047857]",
  Good: "bg-[#ecfdf5] text-[#047857]",
  Assigned: "bg-[#eff6ff] text-[#1d4ed8]",
  Screening: "bg-[#eff6ff] text-[#1d4ed8]",
  "HR Interview": "bg-[#f5f3ff] text-[#6d28d9]",
  "User Interview": "bg-[#f5f3ff] text-[#6d28d9]",
  Offering: "bg-[#fffbeb] text-[#92400e]",
  Draft: "bg-[#fffbeb] text-[#92400e]",
  Damaged: "bg-[#fffbeb] text-[#92400e]",
  Lost: "bg-[#fef2f2] text-[#b91c1c]",
  Void: "bg-[#fef2f2] text-[#b91c1c]",
};

export function StatusPill({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyles[status] ?? statusStyles.Cancelled}`}>{status}</span>;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "accent" | "secondary" | "danger";
  size?: "default" | "icon";
};

export function Button({ variant = "primary", size = "default", className = "", ...props }: ButtonProps) {
  const variants = {
    primary: "bg-[#10b981] text-white hover:bg-[#059669]",
    accent: "bg-[#6d28d9] text-white hover:bg-[#5b21b6]",
    secondary: "border border-[#e5e7eb] bg-white text-[#374151] hover:bg-[#f9fafb]",
    danger: "bg-[#b91c1c] text-white hover:bg-[#991b1b]",
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${size === "icon" ? "size-9" : "px-4 py-2.5"} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`h-10 w-full rounded-xl border border-[#e5e7eb] bg-white px-3 text-sm outline-none transition placeholder:text-[#9ca3af] focus:border-[#a78bfa] focus:ring-2 focus:ring-[#ede9fe] ${className}`} {...props} />;
}

export function Select({ className = "", children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`h-10 rounded-xl border border-[#e5e7eb] bg-white px-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#ede9fe] ${className}`} {...props}>{children}</select>;
}

export function Textarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`min-h-24 w-full resize-y rounded-xl border border-[#e5e7eb] bg-white p-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#ede9fe] ${className}`} {...props} />;
}

export function DateInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <Input type="date" {...props} />;
}

export function FileUpload({ label = "Unggah dokumen" }: { label?: string }) {
  return (
    <label className="flex cursor-pointer flex-col items-center rounded-2xl border border-dashed border-[#d1d5db] bg-[#f9fafb] px-6 py-8 text-center hover:border-[#a78bfa]">
      <UploadCloud className="mb-2 size-6 text-[#6d28d9]" />
      <span className="text-sm font-semibold">{label}</span>
      <span className="mt-1 text-xs text-[#6b7280]">Pilih file atau tarik ke area ini</span>
      <input type="file" className="sr-only" />
    </label>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** "xl" untuk isi berupa tabel lebar. */
  wide?: boolean | "xl";
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div className={`fixed inset-0 z-50 m-0! ${open ? "" : "pointer-events-none"}`} aria-hidden={!open} inert={!open}>
      <div onClick={onClose} className={`absolute inset-0 bg-[#111827]/25 transition-opacity ${open ? "opacity-100" : "opacity-0"}`} />
      <aside role="dialog" aria-modal="true" aria-label={title} className={`absolute right-0 top-0 flex h-full w-full ${wide === "xl" ? "max-w-[1180px]" : wide ? "max-w-[820px]" : "max-w-[600px]"} flex-col bg-white transition-transform duration-300 ${open ? "translate-x-0 shadow-[-20px_0_60px_rgba(17,24,39,0.12)]" : "translate-x-full"}`}>
        <div className="flex h-16 items-center justify-between border-b border-[#e5e7eb] px-6">
          <h2 className="text-base font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-[#f3f4f6]" aria-label="Tutup drawer"><X className="size-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
        {footer && <div className="border-t border-[#e5e7eb] p-5">{footer}</div>}
      </aside>
    </div>
  );
}

export function Toast({
  show,
  message,
  onClose,
}: {
  show: boolean;
  message: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!show) return;
    const timer = setTimeout(onClose, 3500);
    return () => clearTimeout(timer);
  }, [show, onClose]);
  return <div className={`pointer-events-none fixed left-1/2 top-5 z-[80] m-0! max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-xl bg-[#111827] px-4 py-3 text-sm text-white shadow-xl transition ${show ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"}`}>{message}</div>;
}

export function WarningBox({ title, children }: { title: string; children: ReactNode }) {
  return <div className="rounded-xl border border-[#fde68a] bg-[#fffbeb] p-4 text-[#92400e]"><p className="text-sm font-semibold">{title}</p><div className="mt-1 text-xs leading-5">{children}</div></div>;
}

export function EmployeeAvatar({
  name,
  employeeId,
  size = "md",
}: {
  name: string;
  employeeId: string;
  size?: "sm" | "md";
}) {
  const initials = name.split(" ").slice(0, 2).map((part) => part[0]).join("");
  return (
    <div className="flex items-center gap-3">
      <span className={`flex shrink-0 items-center justify-center rounded-full bg-[#ede9fe] font-bold text-[#6d28d9] ${size === "sm" ? "size-8 text-[10px]" : "size-10 text-xs"}`}>{initials}</span>
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold">{name}</span>
        <span className="block font-mono text-[11px] text-[#6b7280]">{employeeId}</span>
      </span>
    </div>
  );
}

type Notice = { id: number; title: string; body: string | null; created_at: string; read_at: string | null };

export function NotificationBell() {
  const [items, setItems] = useState<Notice[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // Notifikasi hanya pelengkap: kalau gagal dimuat, loncengnya kosong saja.
  const load = () => get<Notice[]>("/notifications").then(setItems).catch(() => undefined);
  const unread = items.some((item) => !item.read_at);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60_000);
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => { clearInterval(timer); document.removeEventListener("mousedown", close); };
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((value) => !value)} className="relative rounded-full border border-[#e5e7eb] bg-white p-2.5 hover:bg-[#f9fafb]" aria-label="Notifikasi">
        <Bell className="size-4.5" />
        {unread && <span className="absolute right-1.5 top-1.5 size-2 rounded-full border-2 border-white bg-[#10b981]" />}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_20px_50px_rgba(17,24,39,0.14)]">
          <div className="flex items-center justify-between border-b border-[#e5e7eb] px-4 py-3"><p className="text-sm font-bold">Notifikasi</p>{unread && <button className="text-[11px] font-semibold text-[#6d28d9]" onClick={() => send("POST", "/notifications/read-all").then(load, () => undefined)}>Tandai semua dibaca</button>}</div>
          <div className="max-h-[60vh] overflow-y-auto">
            {items.length ? items.map((item) => (
              <div key={item.id} className="flex gap-3 border-b border-[#e5e7eb] px-4 py-3.5 last:border-0">
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${item.read_at ? "bg-[#d1d5db]" : "bg-[#10b981]"}`} />
                <div><p className="text-[13px] font-semibold">{item.title}</p>{item.body && <p className="mt-1 text-xs leading-5 text-[#6b7280]">{item.body}</p>}<p className="mt-1.5 text-[10px] text-[#9ca3af]">{formatDateTime(item.created_at)}</p></div>
              </div>
            )) : <div className="p-8 text-center text-xs text-[#6b7280]">Belum ada notifikasi.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

export function SelectField({
  label,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  return <label className="flex flex-col gap-1.5"><span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b7280]">{label}</span><div className="relative"><Select className="w-full appearance-none pr-8" {...props}>{children}</Select><ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#6b7280]" /></div></label>;
}
