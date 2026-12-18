import { ArrowUpDown, Download, Eye, FileSpreadsheet, Pencil, Plus, Search, UserRoundPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, Input, Select, StatusPill, Toast } from "../components";
import { CompleteDataModal, ImportEmployeesModal } from "../components/employee/EmployeeModals";
import { EmployeeFormDrawer, EmployeeProfileDrawer } from "../components/employee/EmployeeDrawers";
import { EmployeeCell, LoadState, ModuleHeader, TablePagination } from "../components/shared/ModuleUI";
import { DEPARTMENTS, POSITIONS, WORK_LOCATIONS, formatDate, mergedOptions, yearsOfService } from "../lib/config";
import { saveCsv } from "../lib/api";
import { useEmployeeList } from "../lib/employeeStore";
import { useCompanies, useSession } from "../store";
import type { Employee } from "../types/employee";

type SortKey = keyof Employee | "years";

export default function StaffInformationCenter() {
  const { employees, loading, error } = useEmployeeList();
  const { canWrite } = useSession();
  const companies = useCompanies().list.map((item) => item.code);
  const [company, setCompany] = useState("Semua");
  const [filters, setFilters] = useState({ search: "", department: "", position: "", location: "", status: "" });
  const [sort, setSort] = useState<{ key: SortKey; direction: "asc" | "desc" }>({ key: "id", direction: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [formOpen, setFormOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = employees.find((employee) => employee.dbId === selectedId) ?? null;
  const [importOpen, setImportOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "" });
  const incomplete = employees.filter((employee) => employee.incomplete.length);
  const hasFilter = company !== "Semua" || Object.values(filters).some(Boolean);
  const filtered = useMemo(() => employees.filter((employee) => {
    const query = filters.search.toLowerCase();
    return (company === "Semua" || employee.company === company)
      && (!query || employee.fullName.toLowerCase().includes(query) || employee.id.toLowerCase().includes(query))
      && (!filters.department || employee.department === filters.department)
      && (!filters.position || employee.position === filters.position)
      && (!filters.location || employee.workLocation === filters.location)
      && (!filters.status || employee.status === filters.status);
  }).sort((a, b) => {
    const av = sort.key === "years" ? a.joinDate : String(a[sort.key] ?? "");
    const bv = sort.key === "years" ? b.joinDate : String(b[sort.key] ?? "");
    return av.localeCompare(bv) * (sort.direction === "asc" ? 1 : -1);
  }), [employees, company, filters, sort]);
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const changeFilter = (key: keyof typeof filters, value: string) => { setFilters((current) => ({ ...current, [key]: value })); setPage(1); };
  const reset = () => { setCompany("Semua"); setFilters({ search: "", department: "", position: "", location: "", status: "" }); setPage(1); };
  const toggleSort = (key: SortKey) => setSort((current) => ({ key, direction: current.key === key && current.direction === "asc" ? "desc" : "asc" }));
  const openEdit = (employee: Employee | null) => { setSelectedId(employee?.dbId ?? null); setProfileOpen(false); setFormOpen(true); };
  const openProfile = (employee: Employee) => { setSelectedId(employee.dbId); setProfileOpen(true); };
  const exportCsv = () => {
    if (!filtered.length) return setToast({ show: true, message: "Tidak ada data untuk diekspor" });
    const names = new Map(employees.map((employee) => [employee.id, employee.fullName]));
    const keys = ["Employee ID", "Full Name", "Company", "Department", "Position", "Work Location", "Type", "Status", "Join Date", "Supervisor"];
    const rows = filtered.map((employee) => [employee.id, employee.fullName, employee.company, employee.department, employee.position, employee.workLocation, employee.type, employee.status, employee.joinDate, names.get(employee.supervisor) || ""]);
    saveCsv("employee-database.csv", [keys, ...rows]);
    setToast({ show: true, message: `${filtered.length} data berhasil diekspor` });
  };
  const columns: { key: SortKey | "actions"; label: string }[] = [
    { key: "id", label: "Employee ID" }, { key: "fullName", label: "Employee Name" }, { key: "company", label: "Company" },
    { key: "department", label: "Department" }, { key: "position", label: "Position" }, { key: "workLocation", label: "Work Location" },
    { key: "type", label: "Type" }, { key: "status", label: "Status" }, { key: "joinDate", label: "Join Date" },
    { key: "years", label: "Years of Service" }, { key: "actions", label: "Action" },
  ];
  return <div className="space-y-6">
    <ModuleHeader title="Staff Information Center" subtitle={`${employees.length} karyawan · ${companies.join(", ")} · klik baris untuk melihat detail`} actions={<>{canWrite && <><Button variant="secondary" disabled={!incomplete.length} onClick={() => setCompleteOpen(true)}>Lengkapi Data{incomplete.length ? ` (${incomplete.length})` : ""}</Button><Button variant="secondary" onClick={() => setImportOpen(true)}><FileSpreadsheet className="size-4" />Import Excel</Button></>}<Button variant="secondary" onClick={exportCsv}><Download className="size-4" />Export CSV</Button>{canWrite && <Button variant="accent" onClick={() => openEdit(null)}><Plus className="size-4" />Add New Employee</Button>}</>} />
    {employees.length > 0 && <>
      <div className="flex flex-wrap gap-2">{["Semua", ...companies].map((item) => <button key={item} onClick={() => { setCompany(item); setPage(1); }} className={`rounded-full border px-4 py-2 text-xs font-semibold ${company === item ? "border-[#ddd6fe] bg-[#f5f3ff] text-[#6d28d9]" : "border-[#e5e7eb] bg-white text-[#6b7280]"}`}>{item}<span className="ml-2 rounded-full bg-white/70 px-1.5 py-0.5">{item === "Semua" ? employees.length : employees.filter((entry) => entry.company === item).length}</span></button>)}</div>
      <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6"><div className="relative xl:col-span-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#9ca3af]" /><Input className="pl-9" placeholder="Nama atau Employee ID" value={filters.search} onChange={(event) => changeFilter("search", event.target.value)} /></div><Select value={filters.department} onChange={(event) => changeFilter("department", event.target.value)}><option value="">Semua Department</option>{mergedOptions(DEPARTMENTS, employees, "department").map((item) => <option key={item}>{item}</option>)}</Select><Select value={filters.position} onChange={(event) => changeFilter("position", event.target.value)}><option value="">Semua Position</option>{mergedOptions(POSITIONS, employees, "position").map((item) => <option key={item}>{item}</option>)}</Select><Select value={filters.location} onChange={(event) => changeFilter("location", event.target.value)}><option value="">Semua Lokasi</option>{mergedOptions(WORK_LOCATIONS, employees, "workLocation").map((item) => <option key={item}>{item}</option>)}</Select><Select value={filters.status} onChange={(event) => changeFilter("status", event.target.value)}><option value="">Semua Status</option>{["Probation", "Contract", "Permanent", "Intern", "Resigned"].map((item) => <option key={item}>{item}</option>)}</Select><Button variant="secondary" disabled={!hasFilter} onClick={reset}>Reset</Button></div></div>
    </>}
    {error || loading ? <LoadState loading={loading} error={error} /> : !employees.length ? <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-[#e5e7eb] bg-white px-6 text-center"><span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-[#f5f3ff] text-[#6d28d9]"><UserRoundPlus className="size-6" /></span><h2 className="text-base font-bold">Belum ada data karyawan</h2><p className="mt-2 text-sm text-[#6b7280]">Mulai dengan menambahkan karyawan satu per satu atau impor dari Excel.</p>{canWrite && <div className="mt-5 flex gap-2"><Button variant="accent" onClick={() => openEdit(null)}>Add New Employee</Button><Button variant="secondary" onClick={() => setImportOpen(true)}>Import Excel</Button></div>}</div> :
      <div className="overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white"><div className="overflow-x-auto"><table className="w-full min-w-[1400px] text-left text-[13px]"><thead className="bg-[#f9fafb]"><tr>{columns.map((column) => <th key={column.key} className="border-b border-[#e5e7eb] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b7280]">{column.key === "actions" ? column.label : <button className="flex items-center gap-1" onClick={() => toggleSort(column.key as SortKey)}>{column.label}<ArrowUpDown className="size-3" /></button>}</th>)}</tr></thead><tbody>{visible.map((employee) => <tr key={employee.id} tabIndex={0} onClick={() => openProfile(employee)} onKeyDown={(event) => event.key === "Enter" && openProfile(employee)} className={`cursor-pointer border-b border-[#e5e7eb] last:border-0 hover:bg-[#f5f3ff]/50 ${employee.status === "Resigned" ? "bg-[#f9fafb] text-[#9ca3af]" : ""}`}><td className="px-4 py-3 font-mono text-xs">{employee.id}</td><td className="px-4 py-3"><EmployeeCell employee={employee} incomplete /></td><td className="px-4 py-3">{employee.company}</td><td className="px-4 py-3">{employee.department}</td><td className="px-4 py-3">{employee.position}</td><td className="px-4 py-3">{employee.workLocation}</td><td className="px-4 py-3">{employee.type}</td><td className="px-4 py-3"><StatusPill status={employee.status} /></td><td className="px-4 py-3">{formatDate(employee.joinDate)}</td><td className="px-4 py-3">{yearsOfService(employee.joinDate, employee.resignDate)}</td><td className="px-4 py-3"><div className="flex gap-1"><button aria-label={`View ${employee.fullName}`} onClick={(event) => { event.stopPropagation(); openProfile(employee); }} className="rounded-lg p-2 hover:bg-white"><Eye className="size-4" /></button>{canWrite && <button aria-label={`Edit ${employee.fullName}`} onClick={(event) => { event.stopPropagation(); openEdit(employee); }} className="rounded-lg p-2 hover:bg-white"><Pencil className="size-4" /></button>}</div></td></tr>)}</tbody></table></div>{!filtered.length ? <div className="py-14 text-center"><p className="text-sm font-semibold">Tidak ada karyawan yang cocok.</p><p className="mt-1 text-xs text-[#6b7280]">Ubah kata kunci atau reset filter.</p></div> : <TablePagination page={page} pageSize={pageSize} total={filtered.length} noun="karyawan" onPage={setPage} onPageSize={(size) => { setPageSize(size); setPage(1); }} />}</div>}
    {canWrite && <EmployeeFormDrawer open={formOpen} employee={selected} onClose={() => setFormOpen(false)} onSaved={(_, photoError) => setToast({ show: true, message: photoError ? `Data tersimpan, tetapi foto gagal: ${photoError}` : selected ? "Perubahan berhasil disimpan" : "Karyawan berhasil ditambahkan" })} />}
    <EmployeeProfileDrawer employee={selected} open={profileOpen} onClose={() => setProfileOpen(false)} onEdit={openEdit} readOnly={!canWrite} />
    <ImportEmployeesModal open={importOpen} onClose={() => setImportOpen(false)} onDone={(count) => setToast({ show: true, message: `${count} karyawan berhasil diimpor` })} />
    <CompleteDataModal open={completeOpen} employees={incomplete} onClose={() => setCompleteOpen(false)} onEdit={openEdit} />
    <Toast show={toast.show} message={toast.message} onClose={() => setToast((current) => ({ ...current, show: false }))} />
  </div>;
}
