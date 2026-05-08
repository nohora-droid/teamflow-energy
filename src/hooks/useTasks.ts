import { useEffect, useState, useCallback } from "react";
import { supabase, type Task, type Profile, type TaskStatus, type TaskActivity, type Subtask } from "@/lib/supabase";
import { toast } from "sonner";

const byNewestTask = (a: Task, b: Task) =>
  new Date(b.created_at).getTime() - new Date(a.created_at).getTime();

const bySubtaskPosition = (a: Subtask, b: Subtask) =>
  a.position - b.position || new Date(a.created_at).getTime() - new Date(b.created_at).getTime();

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const [{ data: t, error: te }, { data: p, error: pe }, { data: s, error: se }] = await Promise.all([
      supabase.from("tasks").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*"),
      supabase.from("subtasks").select("*").order("position", { ascending: true }),
    ]);
    if (te) toast.error(te.message);
    if (pe) toast.error(pe.message);
    if (se && se.code !== "42P01") toast.error(se.message);
    setTasks((t as Task[]) ?? []);
    setProfiles((p as Profile[]) ?? []);
    setSubtasks((s as Subtask[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    const ch = supabase
      .channel("tasks-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "tasks" }, (payload) => {
        const task = payload.new as Task;
        setTasks((prev) => [task, ...prev.filter((t) => t.id !== task.id)].sort(byNewestTask));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "tasks" }, (payload) => {
        const task = payload.new as Task;
        setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)).sort(byNewestTask));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "tasks" }, (payload) => {
        const task = payload.old as Pick<Task, "id">;
        setTasks((prev) => prev.filter((t) => t.id !== task.id));
        setSubtasks((prev) => prev.filter((s) => s.task_id !== task.id));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "subtasks" }, (payload) => {
        const subtask = payload.new as Subtask;
        setSubtasks((prev) => [...prev.filter((s) => s.id !== subtask.id), subtask].sort(bySubtaskPosition));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "subtasks" }, (payload) => {
        const subtask = payload.new as Subtask;
        setSubtasks((prev) => prev.map((s) => (s.id === subtask.id ? subtask : s)).sort(bySubtaskPosition));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "subtasks" }, (payload) => {
        const subtask = payload.old as Pick<Subtask, "id">;
        setSubtasks((prev) => prev.filter((s) => s.id !== subtask.id));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "profiles" }, (payload) => {
        const profile = payload.new as Profile;
        setProfiles((prev) => [...prev.filter((p) => p.id !== profile.id), profile]);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, (payload) => {
        const profile = payload.new as Profile;
        setProfiles((prev) => prev.map((p) => (p.id === profile.id ? profile : p)));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "profiles" }, (payload) => {
        const profile = payload.old as Pick<Profile, "id">;
        setProfiles((prev) => prev.filter((p) => p.id !== profile.id));
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [refresh]);

  const logActivity = async (
    taskId: string,
    field: string,
    oldValue: string | null,
    newValue: string | null,
    reason: string | null = null,
  ) => {
    const { data: u } = await supabase.auth.getUser();
    await supabase.from("task_activity").insert({
      task_id: taskId,
      user_id: u.user?.id ?? null,
      field,
      old_value: oldValue,
      new_value: newValue,
      reason,
    });
  };

  const createTask = async (input: Partial<Task>) => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const assigneeIds = (input.assignee_ids && input.assignee_ids.length > 0)
      ? input.assignee_ids.slice(0, 3)
      : input.assignee_id
        ? [input.assignee_id]
        : [u.user.id];
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        title: input.title ?? "Untitled",
        description: input.description ?? null,
        status: input.status ?? "todo",
        due_date: input.due_date ?? null,
        assignee_id: assigneeIds[0] ?? u.user.id,
        assignee_ids: assigneeIds,
        created_by: u.user.id,
        notes: null,
        progress: 0,
        okr_id: input.okr_id ?? null,
        kr_id: input.kr_id ?? null,
      })
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    if (data) {
      setTasks((prev) => [data as Task, ...prev.filter((t) => t.id !== (data as Task).id)].sort(byNewestTask));
      await logActivity(data.id, "created", null, data.title);
    }
    toast.success("Task created");
  };

  const updateTask = async (
    id: string,
    patch: Partial<Task>,
    opts?: { reason?: string | null; previous?: Task },
  ) => {
    const { data, error } = await supabase
      .from("tasks")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    if (data) {
      setTasks((prev) => prev.map((t) => (t.id === (data as Task).id ? (data as Task) : t)).sort(byNewestTask));
    }
    if (opts?.previous && data) {
      const prev = opts.previous;
      const fields: (keyof Task)[] = ["title", "description", "status", "due_date", "notes", "progress", "okr_id", "kr_id"];
      for (const f of fields) {
        const before = (prev as any)[f] ?? null;
        const after = (data as any)[f] ?? null;
        if (String(before) !== String(after)) {
          await logActivity(
            id,
            f,
            before == null ? null : String(before),
            after == null ? null : String(after),
            f === "status" ? opts.reason ?? null : null,
          );
        }
      }
      // Diff assignees
      const beforeIds: string[] = Array.isArray(prev.assignee_ids) && prev.assignee_ids.length > 0
        ? prev.assignee_ids
        : prev.assignee_id ? [prev.assignee_id] : [];
      const afterIds: string[] = Array.isArray((data as Task).assignee_ids) && (data as Task).assignee_ids.length > 0
        ? (data as Task).assignee_ids
        : (data as Task).assignee_id ? [(data as Task).assignee_id!] : [];
      const added = afterIds.filter((x) => !beforeIds.includes(x));
      const removed = beforeIds.filter((x) => !afterIds.includes(x));
      for (const aid of added) await logActivity(id, "assignee_added", null, aid);
      for (const rid of removed) await logActivity(id, "assignee_removed", rid, null);
    }
  };

  const setStatus = async (id: string, status: TaskStatus, reason?: string | null) => {
    const prev = tasks.find((t) => t.id === id);
    const patch: Partial<Task> = { status, status_reason: reason ?? null };
    // reset progress to 0 when first moving into in_progress
    if (status === "in_progress" && prev && prev.status !== "in_progress" && (prev.progress ?? 0) === 0) {
      patch.progress = 0;
    }
    if (status === "done") patch.progress = 100;
    await updateTask(id, patch, { reason, previous: prev });
  };

  const deleteTask = async (id: string) => {
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      setSubtasks((prev) => prev.filter((s) => s.task_id !== id));
      toast.success("Task deleted");
    }
  };

  const fetchActivity = async (taskId: string): Promise<TaskActivity[]> => {
    const { data, error } = await supabase
      .from("task_activity")
      .select("*")
      .eq("task_id", taskId)
      .order("created_at", { ascending: false });
    if (error) {
      toast.error(error.message);
      return [];
    }
    return (data as TaskActivity[]) ?? [];
  };

  // Subtasks
  const addSubtask = async (taskId: string, title: string) => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const existing = subtasks.filter((s) => s.task_id === taskId);
    const { data, error } = await supabase
      .from("subtasks")
      .insert({
        task_id: taskId,
        title,
        done: false,
        created_by: u.user.id,
        position: existing.length,
      })
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    if (data) {
      setSubtasks((prev) => [...prev.filter((s) => s.id !== (data as Subtask).id), data as Subtask].sort(bySubtaskPosition));
      await logActivity(taskId, "subtask_added", null, title);
    }
  };

  const toggleSubtask = async (sub: Subtask) => {
    const { error } = await supabase
      .from("subtasks")
      .update({ done: !sub.done })
      .eq("id", sub.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSubtasks((prev) => prev.map((s) => (s.id === sub.id ? { ...s, done: !sub.done } : s)));
    await logActivity(
      sub.task_id,
      !sub.done ? "subtask_checked" : "subtask_unchecked",
      null,
      sub.title,
    );
  };

  const updateSubtask = async (id: string, title: string) => {
    const sub = subtasks.find((s) => s.id === id);
    const { error } = await supabase.from("subtasks").update({ title }).eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSubtasks((prev) => prev.map((s) => (s.id === id ? { ...s, title } : s)));
    if (sub) await logActivity(sub.task_id, "subtask_edited", sub.title, title);
  };

  const deleteSubtask = async (id: string) => {
    const sub = subtasks.find((s) => s.id === id);
    const { error } = await supabase.from("subtasks").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSubtasks((prev) => prev.filter((s) => s.id !== id));
    if (sub) await logActivity(sub.task_id, "subtask_removed", sub.title, null);
  };

  return {
    tasks, profiles, subtasks, loading,
    createTask, updateTask, setStatus, deleteTask, refresh, fetchActivity,
    addSubtask, toggleSubtask, updateSubtask, deleteSubtask,
  };
}
