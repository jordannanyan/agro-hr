import { useMemo } from "react";
import type { Employee, EmployeeForm, EmployeeHistory } from "../types/employee";
import { ApiError, fetchBlob, send, useApi } from "./api";
import { useCompanies } from "../store";

/** Nama isian di layar ↔ kolom API. Satu tabel untuk membaca, menyimpan, dan menempatkan pesan kesalahan. */
const COLUMNS = {
  fullName: "full_name", gender: "gender", pob: "place_of_birth", dob: "birth_date", phone: "phone",
  email: "personal_email", companyEmail: "company_email", address: "address", department: "department",
  position: "position", workLocation: "work_location", joinDate: "join_date", type: "employment_type",
  status: "employment_status", probationStart: "probation_start", probationEnd: "probation_end",
  contractStart: "contract_start", contractEnd: "contract_end",
} as const;
type Plain = keyof typeof COLUMNS;

const INCOMPLETE_LABELS: Record<string, string> = {
  gender: "Gender", birth_date: "Date of Birth", phone: "Phone", personal_email: "Personal Email",
  company_email: "Company Email", address: "Address",
};
const ERROR_FIELDS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(COLUMNS).map(([field, column]) => [column, field])),
  entity_id: "company", supervisor_id: "supervisor", user_id: "userId", effective_date: "effectiveDate", change_reason: "changeReason",
};

function toEmployee(row: any, companyCode: (id: number) => string): Employee {
  const plain = Object.fromEntries(Object.entries(COLUMNS).map(([field, column]) => [field, row[column] ?? ""])) as Record<Plain, any>;
  return {
    ...plain,
    id: row.employee_code, dbId: row.id, photoFileId: row.photo_file_id, company: companyCode(row.entity_id),
    emergencyContact: { name: row.emergency_name ?? "", relationship: row.emergency_relationship ?? "", phone: row.emergency_phone ?? "" },
    bank: { bankName: row.bank_name ?? "", accountNumber: row.bank_account_number ?? "", accountName: row.bank_account_name ?? "" },
    userId: row.user_id ?? null, userLabel: row.user_username ? `${row.user_name} (${row.user_username})` : "",
    supervisor: row.supervisor_code ?? "", resignDate: row.resign_date ?? "",
    incomplete: (row.incomplete as string[]).map((column) => INCOMPLETE_LABELS[column] ?? column),
    activity: row.activity, exitDate: row.exit_date ?? "", exitReason: row.exit_reason ?? "",
    hasOpenOffboarding: !!row.open_offboarding_id,
  };
}

/** Semua karyawan. Jumlahnya puluhan, jadi penyaringan tetap dilakukan di layar. */
export function useEmployeeList() {
  const { code, list } = useCompanies();
  const { data, loading, error } = useApi<any[]>("/employees");
  const employees = useMemo(() => (data ?? []).map((row) => toEmployee(row, code)), [data, list]);
  return { employees, loading, error };
}
export const useEmployees = () => useEmployeeList().employees;

export type LoginAccount = { id: number; name: string; username: string; email: string | null; position: string | null; company: string | null; employee_id: number | null };
/** Akun yang masih bebas, ditambah akun milik karyawan yang sedang diedit. */
export function useLoginAccounts(active: boolean, employeeId?: number) {
  const { data, error } = useApi<LoginAccount[]>(active ? "/employees/accounts" : null);
  return { accounts: (data ?? []).filter((item) => !item.employee_id || item.employee_id === employeeId), error };
}

export function useEmployeeHistory(employee: Employee | null) {
  const { data, error } = useApi<any>(employee ? `/employees/${employee.dbId}` : null);
  const history: EmployeeHistory[] = (data?.histories ?? []).map((item: any) => ({
    id: item.id, type: item.field === "employment_status" ? "status" : item.field, from: item.old_value ?? "", to: item.new_value ?? "",
    effectiveDate: item.effective_date, reason: item.reason, changedAt: item.created_at, changedBy: item.changed_by_name ?? "Sistem",
  }));
  return { history, error };
}

function toBody(form: EmployeeForm, employees: Employee[]) {
  return {
    ...Object.fromEntries(Object.entries(COLUMNS).map(([field, column]) => [column, form[field as Plain]])),
    emergency_name: form.emergencyContact.name, emergency_relationship: form.emergencyContact.relationship, emergency_phone: form.emergencyContact.phone,
    bank_name: form.bank.bankName, bank_account_number: form.bank.accountNumber, bank_account_name: form.bank.accountName,
    user_id: form.userId,
    supervisor_id: employees.find((entry) => entry.id === form.supervisor)?.dbId ?? null,
  };
}

/** Kesalahan per isian dari server, dengan nama isian di layar. */
export function formErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return { form: error instanceof Error ? error.message : "Gagal menyimpan data" };
  const errors = Object.fromEntries(Object.entries(error.errors).map(([column, message]) => [ERROR_FIELDS[column] ?? "form", message]));
  return Object.keys(errors).length ? errors : { form: error.message };
}

/**
 * Simpan karyawan, lalu fotonya. Bila hanya fotonya yang gagal, karyawannya tetap
 * tersimpan dan `photoError` mengatakannya, supaya orang tidak menyimpan dua kali.
 */
export async function saveEmployee(
  form: EmployeeForm,
  options: { employee: Employee | null; entityId?: number; employees: Employee[]; photo: File | null; effectiveDate: string; changeReason: string },
): Promise<{ id: number; photoError: string }> {
  const body = toBody(form, options.employees);
  const saved = options.employee
    ? await send<any>("PUT", `/employees/${options.employee.dbId}`, { ...body, effective_date: options.effectiveDate, change_reason: options.changeReason })
    : await send<any>("POST", "/employees", { ...body, entity_id: options.entityId });
  let photoError = "";
  if (options.photo) {
    const upload = new FormData();
    upload.append("photo", options.photo);
    try { await send("POST", `/employees/${saved.id}/photo`, upload); } catch (error) { photoError = error instanceof Error ? error.message : "Foto gagal diunggah"; }
  }
  return { id: saved.id, photoError };
}

/** Ubah sebagian data, mis. memperpanjang kontrak. */
export const patchEmployee = (dbId: number, body: Record<string, unknown>) => send("PUT", `/employees/${dbId}`, body);

// Foto butuh token, jadi tidak bisa langsung jadi <img src>. Satu foto cukup diambil sekali.
const photos = new Map<number, Promise<string>>();
export function photoUrl(employee: Employee): Promise<string> {
  const id = employee.photoFileId!;
  let url = photos.get(id);
  if (!url) {
    url = fetchBlob(`/employees/${employee.dbId}/photo`).then((blob) => URL.createObjectURL(blob));
    url.catch(() => photos.delete(id));
    photos.set(id, url);
  }
  return url;
}
