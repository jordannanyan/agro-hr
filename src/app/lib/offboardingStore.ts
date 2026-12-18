import { useMemo } from "react";
import { useCompanies } from "../store";
import type { OffboardingCase, OffboardingDetail, OffboardingPath } from "../types/offboarding";
import { send, useApi } from "./api";

function toCase(row: any, companyCode: (id: number) => string): OffboardingCase {
  return {
    id: row.case_number, dbId: row.id, employeeId: row.employee_code, employeeDbId: row.employee_id, employeeName: row.full_name,
    position: row.position, company: companyCode(row.entity_id), path: row.path === "HR" ? "HR Initiated" : "Employee",
    resignationDate: row.resignation_date, lastWorkingDate: row.last_working_date, reason: row.reason, status: row.status,
    taskCount: Number(row.task_count), taskDone: Number(row.task_done),
    submittedBy: row.submitted_by_name ?? "—", submittedAt: row.created_at, processedBy: row.processed_by_name ?? "",
    processedAt: row.processed_at ?? "", completedAt: row.completed_at ?? "", cancelledAt: row.cancelled_at ?? "", cancelReason: row.cancel_reason ?? "",
  };
}

export function useOffboardingList() {
  const { code, list } = useCompanies();
  const { data, loading, error } = useApi<any[]>("/offboardings");
  const cases = useMemo(() => (data ?? []).map((row) => toCase(row, code)), [data, list]);
  return { cases, loading, error };
}
export const useOffboardingCases = () => useOffboardingList().cases;

export function useOffboardingDetail(dbId: number | null) {
  const { code, list } = useCompanies();
  const { data, error } = useApi<any>(dbId ? `/offboardings/${dbId}` : null);
  const detail = useMemo<OffboardingDetail | null>(() => data && {
    ...toCase(data, code), files: data.files,
    checklist: data.tasks.map((task: any) => ({ id: task.task_no, name: task.name, responsible: task.responsible, status: task.is_done ? "Completed" : "Pending" })),
  }, [data, list]);
  return { detail, error };
}

export function createOffboarding(input: { employeeDbId: number; path: OffboardingPath; resignationDate: string; lastWorkingDate: string; reason: string; files: File[] }) {
  const body = new FormData();
  body.append("employee_id", String(input.employeeDbId));
  body.append("path", input.path === "HR Initiated" ? "HR" : "Employee");
  body.append("resignation_date", input.resignationDate);
  body.append("last_working_date", input.lastWorkingDate);
  body.append("reason", input.reason);
  input.files.forEach((file) => body.append("files", file));
  return send<any>("POST", "/offboardings", body);
}
export const offboardingStep = (dbId: number, step: "process" | "complete" | "cancel", body: object = {}) => send<any>("POST", `/offboardings/${dbId}/${step}`, body);
export const saveChecklist = (dbId: number, tasks: { task_no: number; is_done: boolean }[]) => send("PUT", `/offboardings/${dbId}/tasks`, { tasks });
