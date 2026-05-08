import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://fgkvpqfhiyjloopspgep.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZna3ZwcWZoaXlqbG9vcHNwZ2VwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5MDY1OTYsImV4cCI6MjA5MzQ4MjU5Nn0.DvObh1XRnU_5-jFUJuJw15b9u1buijUnsl9cP-1QaeY";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storage: localStorage,
  },
});

export type TaskStatus = "todo" | "in_progress" | "done" | "cancelled" | "suspended";

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
  cancelled: "Cancelled",
  suspended: "Suspended",
};

export const STATUS_REQUIRES_REASON: TaskStatus[] = ["cancelled", "suspended"];

export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  status_reason: string | null;
  due_date: string | null;
  assignee_id: string | null;
  assignee_ids: string[];
  created_by: string;
  created_at: string;
  updated_at: string;
  notes: string | null;
  progress: number;
  okr_id: string | null;
  kr_id: string | null;
}

export const MAX_ASSIGNEES = 3;

export function getAssigneeIds(task: Pick<Task, "assignee_ids" | "assignee_id"> | null | undefined): string[] {
  if (!task) return [];
  if (Array.isArray(task.assignee_ids) && task.assignee_ids.length > 0) return task.assignee_ids;
  return task.assignee_id ? [task.assignee_id] : [];
}

export interface Subtask {
  id: string;
  task_id: string;
  title: string;
  done: boolean;
  created_by: string;
  created_at: string;
  position: number;
}

export const SUBTASK_ADMIN_EMAIL = "nohora@bia.app";

export interface TaskActivity {
  id: string;
  task_id: string;
  user_id: string | null;
  field: string;
  old_value: string | null;
  new_value: string | null;
  reason: string | null;
  created_at: string;
}
