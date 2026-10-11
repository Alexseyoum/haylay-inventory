import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Search, Users } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { getEmployeeFormOptions, listDepartmentsWithCounts, listDesignationsWithCounts, listEmployees } from "@/server/hr/employees/queries";
import { firstParam } from "@/server/hr/shared";
import { HrTabs } from "@/components/hr/hr-tabs";
import { EmployeeFormSheet } from "@/components/hr/employee-form-sheet";
import { NameDialog } from "@/components/hr/name-dialog";
import { EMPLOYEE_STATUS_LABELS } from "@/components/hr/labels";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Employees" };

export default async function EmployeesPage({ searchParams }: PageProps<"/hr/employees">) {
  const user = await requirePageAbility("read", "Employee");
  if (user.role === "CREATIVE") {
    if (user.employeeId) redirect(`/hr/employees/${user.employeeId}`);
    redirect("/dashboard?denied=1");
  }
  const sp = await searchParams;
  const q = firstParam(sp.q) ?? "";
  const tab = firstParam(sp.tab) ?? "employees";
  const canManage = canDo(user.ability, "create", "Employee");
  const [employees, departments, designations, options] = await Promise.all([
    listEmployees(q),
    listDepartmentsWithCounts(),
    listDesignationsWithCounts(),
    canManage ? getEmployeeFormOptions() : Promise.resolve(null),
  ]);

  return (
    <div>
      <PageHeader title="People" description="Employee profiles, departments and job titles." actions={options ? <EmployeeFormSheet options={options} /> : null} />
      <HrTabs
        defaultValue={["employees", "departments", "titles"].includes(tab) ? tab : "employees"}
        tabs={[
          { value: "employees", label: "Employees", count: employees.length },
          { value: "departments", label: "Departments", count: departments.length },
          { value: "titles", label: "Job titles", count: designations.length },
        ]}
      >
        <TabsContent value="employees">
          <form className="mb-3 flex max-w-sm gap-2" action="/hr/employees" method="get">
            <label htmlFor="q" className="sr-only">
              Search employees
            </label>
            <Input id="q" name="q" defaultValue={q} placeholder="Search by name, number, department…" />
            <Button type="submit" variant="outline" size="icon" aria-label="Search">
              <Search aria-hidden />
            </Button>
          </form>
          {employees.length === 0 ? (
            <EmptyState icon={<Users className="size-5" aria-hidden />} title={q ? "No employees match your search" : "No employees yet"} description={q ? "Try a different name or department." : "Add the first team member."} />
          ) : (
            <div className="overflow-x-auto rounded-lg border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>No.</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Job title</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead>Sign-in</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employees.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-mono text-xs">{e.employeeNo}</TableCell>
                      <TableCell>
                        <Link href={`/hr/employees/${e.id}`} className="font-medium text-brand-teal-700 hover:underline">
                          {e.name}
                        </Link>
                      </TableCell>
                      <TableCell>{e.department?.name ?? "—"}</TableCell>
                      <TableCell>{e.designation?.title ?? "—"}</TableCell>
                      <TableCell>
                        <StatusBadge status={e.status} label={EMPLOYEE_STATUS_LABELS[e.status]} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatDate(e.joinDate)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{e.user?.email ?? "No account"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="departments">
          <GroupList kind="department" rows={departments.map((d) => ({ id: d.id, name: d.name, count: d._count.employees }))} canManage={canManage} />
        </TabsContent>
        <TabsContent value="titles">
          <GroupList kind="designation" rows={designations.map((d) => ({ id: d.id, name: d.title, count: d._count.employees }))} canManage={canManage} />
        </TabsContent>
      </HrTabs>
    </div>
  );
}

function GroupList({ kind, rows, canManage }: { kind: "department" | "designation"; rows: { id: string; name: string; count: number }[]; canManage: boolean }) {
  return (
    <div className="max-w-2xl">
      {canManage ? (
        <div className="mb-3">
          <NameDialog kind={kind} />
        </div>
      ) : null}
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">Nothing here yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="font-medium">{r.name}</span>
              <span className="flex items-center gap-3 text-sm text-muted-foreground">
                {r.count} {r.count === 1 ? "person" : "people"}
                {canManage ? <NameDialog kind={kind} existing={{ id: r.id, name: r.name }} /> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
