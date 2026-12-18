import type { Employee } from "../types/employee";

export const DEPARTMENTS = [
  "Human Resources", "Finance & Accounting", "Legal & Compliance", "Operations",
  "Carbon & MRV", "Community Development", "IT & Data", "Procurement & Logistics",
];
export const POSITIONS = [
  "HR Manager", "HR Officer", "Finance Manager", "Finance Officer", "Accounting Staff",
  "Legal Officer", "Legal Staff", "Operations Manager", "Operations Coordinator",
  "Field Supervisor", "MRV Specialist", "Community Development Officer",
  "Community Facilitator", "Data Analyst", "GIS Analyst", "Logistics Officer",
];
export const WORK_LOCATIONS = ["Jakarta (Head Office)", "Yogyakarta", "Jambi", "Palembang", "Field Site"];
export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Freelance"] as const;
export const EMPLOYMENT_STATUSES = ["Probation", "Contract", "Permanent", "Intern", "Resigned"] as const;

export function mergedOptions(base: readonly string[], employees: Employee[], key: "department" | "position" | "workLocation") {
  return [...new Set([...base, ...employees.map((employee) => employee[key]).filter(Boolean)])].sort();
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${value}T00:00:00`));
}

export function yearsOfService(joinDate: string, exitDate?: string) {
  if (!joinDate) return "—";
  const start = new Date(`${joinDate}T00:00:00`);
  const end = exitDate ? new Date(`${exitDate}T00:00:00`) : new Date();
  let months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth();
  if (end.getDate() < start.getDate()) months -= 1;
  months = Math.max(0, months);
  return `${Math.floor(months / 12)} thn ${months % 12} bln`;
}

export const formatDateTime = (value: string | null | undefined) => value ? new Date(value.replace(" ", "T")).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "—";
export const formatMoney = (value: number | null | undefined) => value == null ? "—" : `Rp ${Number(value).toLocaleString("id-ID")}`;
export const formatMonth = (value: string) => new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(`${value}-01T00:00:00`));

/** Tanggal lokal hari ini; toISOString() memakai UTC dan mundur sehari sebelum jam 7 pagi WIB. */
export function today(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function addDays(value: string, days: number) {
  return new Date(Date.parse(`${value}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}
export const daysUntil = (value: string) => Math.round((Date.parse(`${value}T00:00:00Z`) - Date.parse(`${today()}T00:00:00Z`)) / 86400000);

/** Pilihan yang disimpan singkat di database, ditampilkan lengkap. */
const LABELS: Record<string, string> = {
  Annual: "Cuti Tahunan", Sick: "Sakit", Maternity: "Melahirkan", Paternity: "Istri Melahirkan", Marriage: "Menikah", Bereavement: "Keluarga Meninggal",
  Unpaid: "Tanpa Gaji", Other: "Lainnya",
  SK: "SK — Surat Keputusan", SKK: "SKK — Keterangan Kerja", SP: "SP — Surat Peringatan", ST: "ST — Surat Tugas", PKWT: "PKWT — Perjanjian Kerja", UND: "UND — Undangan", LL: "LL — Lain-lain",
};
export const labelOf = (value: string) => LABELS[value] ?? value;
