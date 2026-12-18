export type OffboardingStatus = "Pending Review" | "In Progress" | "Completed" | "Cancelled";
export type OffboardingPath = "Employee" | "HR Initiated";

export type ChecklistTask = {
  id: number;
  name: string;
  responsible: string;
  status: "Pending" | "Completed";
};

export type OffboardingFile = { id: number; original_name: string };

export type OffboardingCase = {
  /** Nomor kasus, mis. OFF-2026-0001. */
  id: string;
  dbId: number;
  employeeId: string;
  employeeDbId: number;
  employeeName: string;
  position: string;
  company: string;
  path: OffboardingPath;
  resignationDate: string;
  lastWorkingDate: string;
  reason: string;
  status: OffboardingStatus;
  taskCount: number;
  taskDone: number;
  submittedBy: string;
  submittedAt: string;
  processedBy: string;
  processedAt: string;
  completedAt: string;
  cancelledAt: string;
  cancelReason: string;
};

/** Kasus lengkap, diambil saat detailnya dibuka. */
export type OffboardingDetail = OffboardingCase & { checklist: ChecklistTask[]; files: OffboardingFile[] };
