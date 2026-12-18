import { ArrowUpDown, Plus, Search, UserMinus } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, Input, Select, StatusPill, Toast } from "../components";
import { NewOffboardingDrawer, OffboardingDetailDrawer } from "../components/offboarding/OffboardingDrawers";
import { EmployeeCell, LoadState, ModuleHeader, TablePagination } from "../components/shared/ModuleUI";
import { formatDate } from "../lib/config";
import { useEmployees } from "../lib/employeeStore";
import { useOffboardingList } from "../lib/offboardingStore";
import { useCompanies, useSession } from "../store";
import type { OffboardingCase, OffboardingPath } from "../types/offboarding";

export default function EmployeeOffboarding() {
  const employees = useEmployees();
  const { cases, loading, error } = useOffboardingList();
  const { canWrite } = useSession();
  const companies = useCompanies().list;
  const [filters, setFilters] = useState({ search: "", company: "", status: "", path: "" });
  const [sort, setSort] = useState({ key: "id", direction: "desc" as "asc" | "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [newPath, setNewPath] = useState<OffboardingPath>("Employee");
  const [newOpen, setNewOpen] = useState(false);
  const [selected, setSelected] = useState<OffboardingCase | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "" });
  const employeesById = new Map(employees.map((employee) => [employee.id, employee]));
  const filtered = useMemo(() => cases.filter((item) => {
    const employee = employeesById.get(item.employeeId);
    const query = filters.search.toLowerCase();
    return (!query || item.id.toLowerCase().includes(query) || employee?.id.toLowerCase().includes(query) || employee?.fullName.toLowerCase().includes(query))
      && (!filters.company || item.company === filters.company) && (!filters.status || item.status === filters.status) && (!filters.path || item.path === filters.path);
  }).sort((a, b) => {
    const employeeA = employeesById.get(a.employeeId);
    const employeeB = employeesById.get(b.employeeId);
    const get = (item: OffboardingCase, employee: typeof employeeA) => sort.key === "employee" ? employee?.fullName || "" : sort.key === "checklist" ? String(item.taskDone) : String(item[sort.key as keyof OffboardingCase] ?? "");
    return get(a, employeeA).localeCompare(get(b, employeeB)) * (sort.direction === "asc" ? 1 : -1);
  }), [cases, employees, filters, sort]);
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const pending = cases.filter((item) => item.status === "Pending Review").length;
  const inProgress = cases.filter((item) => item.status === "In Progress").length;
  const openNew = (path: OffboardingPath) => { setNewPath(path); setNewOpen(true); };
  const openDetail = (item: OffboardingCase) => { setSelected(item); setDetailOpen(true); };
  const columns = [["id", "Case ID"], ["employee", "Employee"], ["path", "Jalur"], ["resignationDate", "Resignation Date"], ["lastWorkingDate", "Last Working Date"], ["checklist", "Checklist"], ["status", "Status"], ["actions", "Action"]];
  const toggleSort = (key: string) => setSort((current) => ({ key, direction: current.key === key && current.direction === "asc" ? "desc" : "asc" }));
  return <div className="space-y-6">
    <ModuleHeader title="Employee Offboarding" subtitle={`${cases.length} kasus · ${pending} menunggu diproses · ${inProgress} berjalan`} actions={canWrite && <><Button variant="secondary" onClick={() => openNew("Employee")}>Catat Pengajuan Resign</Button><Button variant="accent" onClick={() => openNew("HR Initiated")}><Plus className="size-4" />HR-Initiated Resignation</Button></>} />
    <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"><div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#9ca3af]" /><Input className="pl-9" placeholder="Nama, ID, atau Case ID" value={filters.search} onChange={(event) => { setFilters((current) => ({ ...current, search: event.target.value })); setPage(1); }} /></div><Select value={filters.company} onChange={(event) => setFilters((current) => ({ ...current, company: event.target.value }))}><option value="">Semua Company</option>{companies.map((item) => <option key={item.id}>{item.code}</option>)}</Select><Select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}><option value="">Semua Status</option>{["Pending Review", "In Progress", "Completed", "Cancelled"].map((item) => <option key={item}>{item}</option>)}</Select><Select value={filters.path} onChange={(event) => setFilters((current) => ({ ...current, path: event.target.value }))}><option value="">Semua Jalur</option><option>Employee</option><option>HR Initiated</option></Select></div></div>
    {error || loading ? <LoadState loading={loading} error={error} /> : !cases.length ? <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-[#e5e7eb] bg-white px-5 text-center"><span className="mb-4 flex size-12 items-center justify-center rounded-full bg-[#f5f3ff] text-[#6d28d9]"><UserMinus className="size-5" /></span><p className="text-sm font-bold">Belum ada kasus offboarding.</p><p className="mt-1 text-xs text-[#6b7280]">Pengajuan resign yang dicatat akan muncul di sini.</p></div> :
    <div className="overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white"><div className="overflow-x-auto"><table className="w-full min-w-[1100px] text-left text-[13px]"><thead className="bg-[#f9fafb]"><tr>{columns.map(([key, label]) => <th key={key} className="border-b border-[#e5e7eb] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b7280]">{key === "actions" ? label : <button className="flex items-center gap-1" onClick={() => toggleSort(key)}>{label}<ArrowUpDown className="size-3" /></button>}</th>)}</tr></thead><tbody>{visible.map((item) => {
      const employee = employeesById.get(item.employeeId);
      if (!employee) return null;
      return <tr key={item.id} onClick={() => openDetail(item)} className="cursor-pointer border-b border-[#e5e7eb] last:border-0 hover:bg-[#f5f3ff]/50"><td className="px-4 py-3 font-mono text-xs font-semibold">{item.id}</td><td className="px-4 py-3"><EmployeeCell employee={employee} /><span className="ml-12 font-mono text-[10px] text-[#9ca3af]">{employee.id}</span></td><td className="px-4 py-3">{item.path}</td><td className="px-4 py-3">{formatDate(item.resignationDate)}</td><td className="px-4 py-3">{formatDate(item.lastWorkingDate)}</td><td className="px-4 py-3">{item.taskCount ? <div className="flex min-w-24 items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#e5e7eb]"><div className="h-full bg-[#10b981]" style={{ width: `${item.taskDone / item.taskCount * 100}%` }} /></div><span className="text-[11px]">{item.taskDone}/{item.taskCount}</span></div> : "–"}</td><td className="px-4 py-3"><StatusPill status={item.status} /></td><td className="px-4 py-3"><Button variant="secondary" className="px-3 py-1.5" onClick={(event) => { event.stopPropagation(); openDetail(item); }}>{canWrite && item.status === "Pending Review" ? "Proses" : "Detail"}</Button></td></tr>;
    })}</tbody></table></div>{!filtered.length ? <div className="py-12 text-center text-sm text-[#6b7280]">Tidak ada kasus yang cocok dengan filter.</div> : <TablePagination page={page} pageSize={pageSize} total={filtered.length} noun="kasus" onPage={setPage} onPageSize={(size) => { setPageSize(size); setPage(1); }} />}</div>}
    <NewOffboardingDrawer open={newOpen} path={newPath} onClose={() => setNewOpen(false)} onCreated={(item) => setToast({ show: true, message: `${item} berhasil dibuat` })} />
    <OffboardingDetailDrawer item={selected} open={detailOpen} onClose={() => setDetailOpen(false)} onMessage={(message) => setToast({ show: true, message })} />
    <Toast show={toast.show} message={toast.message} onClose={() => setToast((current) => ({ ...current, show: false }))} />
  </div>;
}
