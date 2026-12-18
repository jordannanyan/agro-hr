export type EmploymentStatus = "Probation" | "Contract" | "Permanent" | "Intern" | "Resigned";
export type EmploymentType = "Full-time" | "Part-time" | "Freelance";

export type EmployeeHistory = {
  id: number;
  type: "department" | "position" | "status";
  from: string;
  to: string;
  effectiveDate: string;
  reason: string;
  changedAt: string;
  changedBy: string;
};

export type Employee = {
  /** Nomor karyawan, mis. SNBS-001. Inilah yang ditampilkan dan dicari. */
  id: string;
  /** Kunci di database, dipakai saat memanggil API. */
  dbId: number;
  fullName: string;
  gender: "Male" | "Female" | "";
  pob: string;
  dob: string;
  phone: string;
  email: string;
  companyEmail: string;
  address: string;
  emergencyContact: { name: string; relationship: string; phone: string };
  /** Id berkas foto terbaru; null = belum ada. */
  photoFileId: number | null;
  company: string;
  department: string;
  position: string;
  workLocation: string;
  joinDate: string;
  type: EmploymentType | "";
  status: EmploymentStatus | "";
  supervisor: string;
  /** Akun login agro milik karyawan ini; null = belum dihubungkan. */
  userId: number | null;
  userLabel: string;
  probationStart: string;
  probationEnd: string;
  contractStart: string;
  contractEnd: string;
  resignDate: string;
  bank: { bankName: string; accountNumber: string; accountName: string };
  incomplete: string[];
  /** Dihitung server: kontrak yang lewat dianggap nonaktif. */
  activity: "Active" | "Resigned" | "Contract Expired";
  exitDate: string;
  exitReason: string;
  hasOpenOffboarding: boolean;
};

/** Isian form; sisanya diisi server. */
export type EmployeeForm = Omit<Employee, "id" | "userLabel" | "dbId" | "photoFileId" | "resignDate" | "incomplete" | "activity" | "exitDate" | "exitReason" | "hasOpenOffboarding">;
