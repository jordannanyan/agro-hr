import { ArrowUpDown, Eye, FileText, Search, UsersRound } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Input, Select, StatusPill } from "../components";
import { EmployeeProfileDrawer } from "../components/employee/EmployeeDrawers";
import { EmployeeCell, LoadState, ModuleHeader, TablePagination } from "../components/shared/ModuleUI";
import { DEPARTMENTS, formatDate, mergedOptions } from "../lib/config";
import { useEmployeeList } from "../lib/employeeStore";
import { useCompanies } from "../store";
import type { Employee } from "../types/employee";

export default function EmployeeStatusList({ mode }: { mode: "active" | "inactive" }) {
  const { employees, loading, error } = useEmployeeList();
  const companies = useCompanies().list;
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [company, setCompany] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState({ key: "id", direction: "asc" as "asc" | "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<Employee | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  // Karyawan yang offboarding-nya masih berjalan tetap dihitung aktif sampai hari terakhirnya.
  const source = employees.filter((employee) => (employee.activity === "Active") === (mode === "active"));
  const filtered = source.filter((employee) => {
    const query = search.toLowerCase();
    const rowStatus = mode === "active" ? employee.status : employee.activity;
    return (!query || employee.fullName.toLowerCase().includes(query) || employee.id.toLowerCase().includes(query))
      && (!company || employee.company === company) && (!department || employee.department === department) && (!status || rowStatus === status);
  }).sort((a, b) => {
    const get = (employee: Employee) => String(employee[sort.key as keyof Employee] ?? "");
    return get(a).localeCompare(get(b)) * (sort.direction === "asc" ? 1 : -1);
  });
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const toggleSort = (key: string) => setSort((current) => ({ key, direction: current.key === key && current.direction === "asc" ? "desc" : "asc" }));
  const openProfile = (employee: Employee) => { setSelected(employee); setProfileOpen(true); };
  const documentPage = (employee: Employee) => navigate(`/contract-documents/document-management?search=${encodeURIComponent(employee.id)}`);
  const activeColumns = [
    ["id", "Employee ID"], ["fullName", "Employee Name"], ["department", "Department"], ["position", "Position"],
    ["joinDate", "Join Date"], ["type", "Contract Type"], ["contractStart", "Contract Start"], ["contractEnd", "Contract End"],
    ["status", "Employment Status"], ["actions", "Action"],
  ];
  const inactiveColumns = [
    ["id", "Employee ID"], ["fullName", "Employee Name"], ["department", "Last Department"], ["position", "Last Position"],
    ["joinDate", "Join Date"], ["exitDate", "Exit Date"], ["exitReason", "Exit Reason"], ["activity", "Status"], ["actions", "Action"],
  ];
  const columns = mode === "active" ? activeColumns : inactiveColumns;
  const title = mode === "active" ? "Active Employee" : "Inactive Employee";
  const subtitle = mode === "active" ? `${source.length} karyawan aktif · sumber data: Employee Database` : `${source.length} karyawan nonaktif (resign atau kontrak berakhir) · sumber data: Employee Database`;

  return <div className="space-y-6">
    <ModuleHeader title={title} subtitle={subtitle} />
    {error || loading ? <LoadState loading={loading} error={error} /> : <>
      <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"><div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#9ca3af]" /><Input className="pl-9" placeholder="Nama atau Employee ID" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></div><Select value={company} onChange={(event) => { setCompany(event.target.value); setPage(1); }}><option value="">Semua Company</option>{companies.map((item) => <option key={item.id}>{item.code}</option>)}</Select><Select value={department} onChange={(event) => { setDepartment(event.target.value); setPage(1); }}><option value="">Semua Department</option>{mergedOptions(DEPARTMENTS, employees, "department").map((item) => <option key={item}>{item}</option>)}</Select><Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">Semua Status</option>{(mode === "active" ? ["Probation", "Contract", "Permanent", "Intern"] : ["Resigned", "Contract Expired"]).map((item) => <option key={item}>{item}</option>)}</Select></div></div>
      {!source.length ? <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-[#e5e7eb] bg-white text-center"><span className="mb-4 flex size-12 items-center justify-center rounded-full bg-[#f5f3ff] text-[#6d28d9]"><UsersRound className="size-5" /></span><p className="text-sm font-bold">{mode === "active" ? "Belum ada karyawan aktif." : "Belum ada karyawan nonaktif."}</p></div> :
      <div className="overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white"><div className="overflow-x-auto"><table className="w-full min-w-[1200px] text-left text-[13px]"><thead className="bg-[#f9fafb]"><tr>{columns.map(([key, label]) => <th key={key} className="border-b border-[#e5e7eb] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b7280]">{key === "actions" ? label : <button className="flex items-center gap-1" onClick={() => toggleSort(key)}>{label}<ArrowUpDown className="size-3" /></button>}</th>)}</tr></thead><tbody>{visible.map((employee) => {
        const contractStart = employee.contractStart || employee.probationStart;
        const contractEnd = employee.contractEnd || employee.probationEnd;
        const mapping: Record<string, string> = { Permanent: "PKWTT (Tetap)", Contract: "PKWT (Kontrak)", Probation: "Probation", Intern: "Magang" };
        return <tr key={employee.id} tabIndex={0} onKeyDown={(event) => event.key === "Enter" && openProfile(employee)} onClick={() => openProfile(employee)} className="cursor-pointer border-b border-[#e5e7eb] last:border-0 hover:bg-[#f5f3ff]/50"><td className="px-4 py-3 font-mono text-xs">{employee.id}</td><td className="px-4 py-3"><EmployeeCell employee={employee} /></td><td className="px-4 py-3">{employee.department}</td><td className="px-4 py-3">{employee.position}</td><td className="px-4 py-3">{formatDate(employee.joinDate)}</td>{mode === "active" ? <><td className="px-4 py-3">{mapping[employee.status] || employee.type}</td><td className="px-4 py-3">{formatDate(contractStart)}</td><td className="px-4 py-3">{formatDate(contractEnd)}</td><td className="px-4 py-3"><StatusPill status={employee.status} />{employee.hasOpenOffboarding && <span className="mt-1 block text-[10px] font-medium text-[#b45309]">offboarding berjalan</span>}</td></> : <><td className="px-4 py-3">{formatDate(employee.exitDate)}</td><td className="max-w-[240px] px-4 py-3">{employee.exitReason || "—"}</td><td className="px-4 py-3"><StatusPill status={employee.activity} /></td></>}<td className="px-4 py-3"><div className="flex gap-1"><button aria-label={`View ${employee.fullName}`} onClick={(event) => { event.stopPropagation(); openProfile(employee); }} className="rounded-lg p-2 hover:bg-white"><Eye className="size-4" /></button><button aria-label={`Dokumen ${employee.fullName}`} onClick={(event) => { event.stopPropagation(); documentPage(employee); }} className="rounded-lg p-2 hover:bg-white"><FileText className="size-4" /></button></div></td></tr>;
      })}</tbody></table></div>{!filtered.length ? <div className="py-12 text-center text-sm text-[#6b7280]">Tidak ada data yang cocok dengan filter.</div> : <TablePagination page={page} pageSize={pageSize} total={filtered.length} noun="karyawan" onPage={setPage} onPageSize={(size) => { setPageSize(size); setPage(1); }} />}</div>}
    </>}
    <EmployeeProfileDrawer readOnly employee={selected} open={profileOpen} onClose={() => setProfileOpen(false)} onEdit={() => {}} />
  </div>;
}
