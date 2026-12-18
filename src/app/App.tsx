import {
  Banknote,
  BriefcaseBusiness,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Clock3,
  FileText,
  FolderKanban,
  Home,
  IdCard,
  LogOut,
  Menu,
  Plane,
  ReceiptText,
  Users,
  WalletCards,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { Button, EmployeeAvatar, NotificationBell, PageHeader } from "./components";
import { AccessDenied, LoadState } from "./components/shared/ModuleUI";
import { AGRO_WEB_URL } from "./lib/api";
import EmployeeOffboarding from "./pages/EmployeeOffboarding";
import EmployeeStatusList from "./pages/EmployeeStatusList";
import Login from "./pages/Login";
import { Assets, CandidateDatabase, DocumentManagement, EmployeeRequests, JobVacancies, LeaveRequests, Letters, ManpowerRequests, Onboarding, Payrolls, Salaries, Tabbed } from "./pages/modules";
import { AttendanceRecap, ContractMonitoring, DailyAttendance, LeaveBalances, RecruitmentDashboard, RecruitmentTracking } from "./pages/special";
import StaffInformationCenter from "./pages/StaffInformationCenter";
import { SessionProvider, useSession } from "./store";

type NavItem = { label: string; path: string };
type NavGroup = { label: string; icon: LucideIcon; items?: NavItem[]; path?: string };

const navigation: NavGroup[] = [
  {
    label: "Employee Database",
    icon: Users,
    items: [
      { label: "Staff Information Center", path: "/employees/database" },
      { label: "Active Employee", path: "/contracts/active" },
      { label: "Inactive Employee", path: "/contracts/inactive" },
      { label: "Employee Offboarding", path: "/employees/offboarding" },
    ],
  },
  {
    label: "Contract & Documents",
    icon: FileText,
    items: [
      { label: "Document Management", path: "/contract-documents/document-management" },
      { label: "Contract Monitoring", path: "/contract-documents/contract-monitoring" },
    ],
  },
  {
    label: "Recruitment & Onboarding",
    icon: BriefcaseBusiness,
    items: [
      { label: "Recruitment Dashboard", path: "/recruitment/recruitment-dashboard" },
      { label: "Manpower Request (RFS)", path: "/recruitment/manpower-request" },
      { label: "Job Vacancy", path: "/recruitment/job-vacancy" },
      { label: "Candidate Database", path: "/recruitment/candidate-database" },
      { label: "Recruitment Tracking", path: "/recruitment/recruitment-tracking" },
      { label: "Onboarding", path: "/recruitment/onboarding" },
    ],
  },
  { label: "Employee Requests", icon: ClipboardList, path: "/employee-requests" },
  { label: "Attendance", icon: Clock3, path: "/attendance" },
  { label: "Leave Management", icon: Plane, path: "/leave-management" },
  { label: "Payroll & Compensation", icon: WalletCards, path: "/payroll-compensation" },
  { label: "Asset & Nomor Surat", icon: FolderKanban, path: "/asset-nomor-surat" },
];

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const location = useLocation();
  const { user, logout } = useSession();
  const [expanded, setExpanded] = useState<string[]>(() =>
    navigation.filter((group) => group.items?.some((item) => location.pathname.startsWith(item.path))).map((group) => group.label),
  );

  useEffect(() => {
    const activeGroup = navigation.find((group) => group.items?.some((item) => location.pathname.startsWith(item.path)));
    if (activeGroup) setExpanded((items) => items.includes(activeGroup.label) ? items : [...items, activeGroup.label]);
    onClose();
  }, [location.pathname]);

  const content = (
    <aside className="flex h-full w-[272px] flex-col border-r border-[#e5e7eb] bg-white">
      <div className="flex h-[72px] items-center justify-between border-b border-[#e5e7eb] px-5">
        <NavLink to="/" className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#111827] text-sm font-bold text-white">HR</span>
          <span><span className="block text-sm font-bold">HR Hub</span><span className="block text-[10px] font-medium tracking-[0.08em] text-[#9ca3af]">WORKSPACE</span></span>
        </NavLink>
        <button className="rounded-full p-2 hover:bg-[#f3f4f6] lg:hidden" onClick={onClose} aria-label="Tutup menu"><X className="size-5" /></button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-5">
        <NavLink to="/" className={({ isActive }) => `mb-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition ${isActive ? "bg-[#f5f3ff] text-[#6d28d9]" : "text-[#4b5563] hover:bg-[#f9fafb]"}`}>
          <Home className="size-4.5" /> Beranda
        </NavLink>
        <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.08em] text-[#9ca3af]">Employee Management</p>
        <div className="space-y-1">
          {navigation.map((group) => {
            const Icon = group.icon;
            if (group.path) {
              return (
                <NavLink key={group.label} to={group.path} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${isActive ? "bg-[#f5f3ff] text-[#6d28d9]" : "text-[#4b5563] hover:bg-[#f9fafb]"}`}>
                  <Icon className="size-4.5 shrink-0" /><span>{group.label}</span>
                </NavLink>
              );
            }
            const isOpen = expanded.includes(group.label);
            return (
              <div key={group.label}>
                <button onClick={() => setExpanded((items) => isOpen ? items.filter((item) => item !== group.label) : [...items, group.label])} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-[#4b5563] hover:bg-[#f9fafb]">
                  <Icon className="size-4.5 shrink-0" /><span className="flex-1">{group.label}</span>{isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                </button>
                {isOpen && (
                  <div className="ml-5 border-l border-[#e5e7eb] py-1 pl-3">
                    {group.items?.map((item) => (
                      <NavLink key={item.path} to={item.path} className={({ isActive }) => `my-0.5 block rounded-lg px-3 py-2 text-[12px] leading-4 transition ${isActive ? "bg-[#f5f3ff] font-semibold text-[#6d28d9]" : "text-[#6b7280] hover:bg-[#f9fafb] hover:text-[#111827]"}`}>
                        {item.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>
      <div className="border-t border-[#e5e7eb] p-4">
        <div className="flex items-center justify-between">
          <EmployeeAvatar name={user!.name} employeeId={user!.role} size="sm" />
          <button onClick={logout} aria-label="Keluar" title="Keluar" className="rounded-full p-2 text-[#9ca3af] hover:bg-[#f3f4f6] hover:text-[#111827]"><LogOut className="size-4" /></button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">{content}</div>
      <div className={`fixed inset-0 z-50 lg:hidden ${open ? "" : "pointer-events-none"}`}>
        <div className={`absolute inset-0 bg-[#111827]/30 transition-opacity ${open ? "opacity-100" : "opacity-0"}`} onClick={onClose} />
        <div className={`absolute inset-y-0 left-0 transition-transform duration-300 ${open ? "translate-x-0" : "-translate-x-full"}`}>{content}</div>
      </div>
    </>
  );
}

function TopHeader({ onMenu }: { onMenu: () => void }) {
  const { user } = useSession();
  return (
    <header className="flex h-[72px] items-center justify-between border-b border-[#e5e7eb] bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button onClick={onMenu} className="rounded-full border border-[#e5e7eb] p-2.5 lg:hidden" aria-label="Buka menu"><Menu className="size-4.5" /></button>
        <div className="min-w-0"><p className="truncate text-sm font-bold sm:text-base">HR Hub JNBS · SNBS · WLI</p><p className="mt-0.5 hidden text-[11px] text-[#6b7280] sm:block">Satu ruang kerja untuk seluruh tim</p></div>
      </div>
      <div className="flex items-center gap-3">
        <NotificationBell />
        <div className="hidden h-8 w-px bg-[#e5e7eb] sm:block" />
        <div className="hidden sm:block"><EmployeeAvatar name={user!.name} employeeId={user!.role} size="sm" /></div>
      </div>
    </header>
  );
}

const financeCards = [
  { title: "Fund Request", description: "Pengajuan dan pemantauan kebutuhan dana.", icon: CircleDollarSign, path: "/financial/fund-request" },
  { title: "Payment Request", description: "Pengelolaan permintaan pembayaran.", icon: ReceiptText, path: "/reimbursement" },
  { title: "Perdiem", description: "Pengajuan biaya perjalanan dinas.", icon: Banknote, path: "" },
];

function HomePage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Beranda" subtitle="Selamat datang di ruang kerja HR Hub JNBS · SNBS · WLI" />
      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold">Finance</h2><span className="text-[11px] text-[#9ca3af]">3 menu</span></div>
        <div className="grid gap-4 md:grid-cols-3">
          {financeCards.map(({ title, description, icon: Icon, path }) => {
            const card = "group block rounded-2xl border border-[#e5e7eb] bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#ddd6fe] hover:shadow-[0_12px_32px_rgba(17,24,39,0.06)]";
            const body = <>
              <div className="flex items-start justify-between"><span className="flex size-10 items-center justify-center rounded-xl bg-[#f5f3ff] text-[#6d28d9]"><Icon className="size-5" /></span><ChevronRight className="size-4 text-[#d1d5db] transition group-hover:text-[#6d28d9]" /></div>
              <h3 className="mt-5 text-sm font-bold">{title}</h3><p className="mt-1.5 text-xs leading-5 text-[#6b7280]">{description}</p>
              <div className="mt-5 border-t border-[#e5e7eb] pt-4"><span className={`text-[11px] font-semibold ${path ? "text-[#6d28d9]" : "text-[#9ca3af]"}`}>{path ? "Buka di web Finance" : "Akan dibangun berikutnya"}</span></div>
            </>;
            return path ? <a key={title} href={`${AGRO_WEB_URL}${path}`} target="_blank" rel="noreferrer" className={card}>{body}</a> : <div key={title} className={card}>{body}</div>;
          })}
        </div>
      </section>
    </div>
  );
}

function NotFound() {
  return <div className="space-y-6"><PageHeader title="Halaman tidak ditemukan" subtitle="Alamatnya mungkin salah atau sudah berubah. Pilih menu di samping." /></div>;
}

const pages: Record<string, ReactNode> = {
  "/": <HomePage />,
  "/employees/database": <StaffInformationCenter />,
  "/contracts/active": <EmployeeStatusList key="active" mode="active" />,
  "/contracts/inactive": <EmployeeStatusList key="inactive" mode="inactive" />,
  "/employees/offboarding": <EmployeeOffboarding />,
  "/contract-documents/document-management": <DocumentManagement />,
  "/contract-documents/contract-monitoring": <ContractMonitoring />,
  "/recruitment/recruitment-dashboard": <RecruitmentDashboard />,
  "/recruitment/manpower-request": <ManpowerRequests />,
  "/recruitment/job-vacancy": <JobVacancies />,
  "/recruitment/candidate-database": <CandidateDatabase />,
  "/recruitment/recruitment-tracking": <RecruitmentTracking />,
  "/recruitment/onboarding": <Onboarding />,
  "/employee-requests": <EmployeeRequests />,
  "/attendance": <Tabbed key="attendance" parts={[{ label: "Harian", page: (tabs) => <DailyAttendance tabs={tabs} /> }, { label: "Rekap Bulanan", page: (tabs) => <AttendanceRecap tabs={tabs} /> }]} />,
  "/leave-management": <Tabbed key="leave" parts={[{ label: "Pengajuan", page: (tabs) => <LeaveRequests tabs={tabs} /> }, { label: "Saldo Cuti", page: (tabs) => <LeaveBalances tabs={tabs} /> }]} />,
  "/payroll-compensation": <Tabbed key="payroll" parts={[{ label: "Payroll", page: (tabs) => <Payrolls tabs={tabs} /> }, { label: "Data Gaji", page: (tabs) => <Salaries tabs={tabs} /> }]} />,
  "/asset-nomor-surat": <Tabbed key="asset" parts={[{ label: "Aset", page: (tabs) => <Assets tabs={tabs} /> }, { label: "Nomor Surat", page: (tabs) => <Letters tabs={tabs} /> }]} />,
};

function Shell() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="min-h-screen bg-[#f9fafb] text-[#111827]">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="min-h-screen lg:pl-[272px]">
        <TopHeader onMenu={() => setMenuOpen(true)} />
        <main className="mx-auto max-w-[1400px] p-4 sm:p-6 lg:p-8">
          <Routes>
            {Object.entries(pages).map(([path, page]) => <Route key={path} path={path} element={page} />)}
            <Route path="/contracts/documents" element={<Navigate to="/contract-documents/document-management" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function Gate() {
  const { user, checking, allowed, logout } = useSession();
  if (checking) return <div className="mx-auto max-w-lg p-6 pt-24"><LoadState loading error="" /></div>;
  if (!user) return <Login />;
  if (!allowed) return <div className="mx-auto max-w-lg space-y-4 p-6 pt-24 text-center"><AccessDenied role={user.role} /><Button variant="secondary" onClick={logout}>Keluar</Button></div>;
  return <Shell />;
}

export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </SessionProvider>
  );
}
