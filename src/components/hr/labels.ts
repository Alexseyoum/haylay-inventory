// Display labels shared by HR pages and client components (pure constants, no server imports).

export type HrRole = "OWNER" | "MANAGER" | "HR" | "CREATIVE";

export const ROLE_SHORT: Record<HrRole, string> = {
  OWNER: "Owner",
  MANAGER: "Manager",
  HR: "HR",
  CREATIVE: "Creative",
};

export const APPROVER_ROLES: Array<{ value: "OWNER" | "MANAGER" | "HR"; label: string }> = [
  { value: "HR", label: "HR" },
  { value: "MANAGER", label: "Manager" },
  { value: "OWNER", label: "Owner" },
];

export const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "ON_LEAVE", "HALF_DAY", "REMOTE"] as const;
export type AttendanceStatusValue = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_LABELS: Record<AttendanceStatusValue, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  ON_LEAVE: "On leave",
  HALF_DAY: "Half day",
  REMOTE: "Remote",
};

export const EMPLOYEE_STATUSES = ["ACTIVE", "ON_LEAVE", "INACTIVE"] as const;
export type EmployeeStatusValue = (typeof EMPLOYEE_STATUSES)[number];

export const EMPLOYEE_STATUS_LABELS: Record<EmployeeStatusValue, string> = {
  ACTIVE: "Active",
  ON_LEAVE: "On leave",
  INACTIVE: "Inactive",
};

export const LEAVE_STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
export type LeaveStatusValue = (typeof LEAVE_STATUSES)[number];

export const LEAVE_STATUS_LABELS: Record<LeaveStatusValue, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
