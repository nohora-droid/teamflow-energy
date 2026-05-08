import { differenceInCalendarDays, format, isToday, isTomorrow, parseISO } from "date-fns";
import { SUBTASK_ADMIN_EMAIL, type Task } from "@/lib/supabase";

export interface TaskPermissions {
  canEditAll: boolean;       // title, description, due date, assignee, delete
  canEditAssignee: boolean;  // status, progress, notes, subtasks, complete
}

export function getTaskPermissions(
  task: Pick<Task, "created_by" | "assignee_id" | "assignee_ids"> | null | undefined,
  user: { id: string; email?: string | null } | null | undefined,
): TaskPermissions {
  if (!task || !user) return { canEditAll: false, canEditAssignee: false };
  const isCreator = user.id === task.created_by;
  const isAdmin = !!user.email && user.email === SUBTASK_ADMIN_EMAIL;
  const assignees = Array.isArray(task.assignee_ids) && task.assignee_ids.length > 0
    ? task.assignee_ids
    : task.assignee_id
    ? [task.assignee_id]
    : [];
  const isAssignee = assignees.includes(user.id);
  const canEditAll = isCreator || isAdmin;
  return { canEditAll, canEditAssignee: canEditAll || isAssignee };
}

export type DueState = "overdue" | "soon" | "normal" | "none";

export function getDueState(due: string | null): DueState {
  if (!due) return "none";
  const d = parseISO(due);
  const diff = differenceInCalendarDays(d, new Date());
  if (diff < 0) return "overdue";
  if (isToday(d) || isTomorrow(d) || diff <= 1) return "soon";
  return "normal";
}

export function formatDue(due: string | null) {
  if (!due) return "";
  const d = parseISO(due);
  if (isToday(d)) return "Today";
  if (isTomorrow(d)) return "Tomorrow";
  return format(d, "MMM d");
}

export function dueClass(state: DueState) {
  switch (state) {
    case "overdue":
      return "text-destructive bg-destructive/10";
    case "soon":
      return "text-warning bg-warning/10";
    case "normal":
      return "text-muted-foreground bg-muted";
    default:
      return "text-muted-foreground bg-muted";
  }
}

export function initials(name: string | null | undefined) {
  if (!name) return "?";
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function avatarColor(id: string) {
  const colors = [
    "bg-primary text-primary-foreground",
    "bg-accent text-accent-foreground",
    "bg-pink text-foreground",
    "bg-warning text-warning-foreground",
    "bg-foreground text-background",
  ];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return colors[h % colors.length];
}
