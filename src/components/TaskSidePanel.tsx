import { useEffect, useMemo, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2, History, Plus, X, Lock } from "lucide-react";
import { format, parseISO } from "date-fns";
import {
  STATUS_LABELS,
  STATUS_REQUIRES_REASON,
  type Profile,
  type Subtask,
  type Task,
  type TaskActivity,
  type TaskStatus,
} from "@/lib/supabase";
import { UserAvatar } from "./UserAvatar";
import { useAuth } from "@/contexts/AuthContext";
import { AssigneePicker } from "@/components/AssigneePicker";
import { getTaskPermissions } from "@/lib/taskUtils";
import { OKRS, findOkr } from "@/lib/okrs";
import { supabase } from "@/lib/supabase";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";

interface Props {
  task: Task | null;
  profiles: Profile[];
  subtasks: Subtask[];
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSave: (id: string, patch: Partial<Task>, opts?: { reason?: string | null; previous?: Task }) => Promise<void> | void;
  onDelete: (id: string) => void;
  fetchActivity: (taskId: string) => Promise<TaskActivity[]>;
  onAddSubtask: (taskId: string, title: string) => Promise<void> | void;
  onToggleSubtask: (sub: Subtask) => Promise<void> | void;
  onUpdateSubtask: (id: string, title: string) => Promise<void> | void;
  onDeleteSubtask: (id: string) => Promise<void> | void;
}

export function TaskSidePanel({
  task, profiles, subtasks, open, onOpenChange, onSave, onDelete, fetchActivity,
  onAddSubtask, onToggleSubtask, onUpdateSubtask, onDeleteSubtask,
}: Props) {
  const { user } = useAuth();
  const [draft, setDraft] = useState<Task | null>(task);
  const [reason, setReason] = useState("");
  const [activity, setActivity] = useState<TaskActivity[]>([]);
  const [saving, setSaving] = useState(false);
  const [newSubtask, setNewSubtask] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState<{ okr_id: string; kr_id: string; confidence: string; explanation: string } | null>(null);

  useEffect(() => {
    if (task) {
      const ids = (task.assignee_ids && task.assignee_ids.length > 0)
        ? task.assignee_ids
        : task.assignee_id ? [task.assignee_id] : [];
      setDraft({ ...task, assignee_ids: ids });
    } else {
      setDraft(task);
    }
    setReason("");
    setNewSubtask("");
    setEditingId(null);
    if (task && open) {
      fetchActivity(task.id).then(setActivity);
    } else {
      setActivity([]);
    }
  }, [task, open, fetchActivity]);

  const taskSubtasks = useMemo(
    () => subtasks.filter((s) => task && s.task_id === task.id),
    [subtasks, task],
  );

  if (!draft || !task) return null;

  const profileMap = Object.fromEntries(profiles.map((p) => [p.id, p]));
  const statusChanged = draft.status !== task.status;
  const reasonRequired = statusChanged && STATUS_REQUIRES_REASON.includes(draft.status);
  const canSave = !reasonRequired || reason.trim().length > 0;
  const perms = getTaskPermissions(task, user);
  const canManageSubtasks = perms.canEditAssignee;
  const canEditAll = perms.canEditAll;
  const canEditAssignee = perms.canEditAssignee;
  const readOnly = !canEditAssignee;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    const draftAssignees = (draft.assignee_ids ?? []).slice(0, 3);
    const patch: Partial<Task> = {
      title: draft.title,
      description: draft.description,
      status: draft.status,
      due_date: draft.due_date,
      assignee_id: draftAssignees[0] ?? null,
      assignee_ids: draftAssignees,
      notes: draft.notes,
      progress: draft.status === "in_progress" ? draft.progress ?? 0 : task.progress,
      okr_id: draft.okr_id ?? null,
      kr_id: draft.kr_id ?? null,
      status_reason: statusChanged
        ? STATUS_REQUIRES_REASON.includes(draft.status)
          ? reason.trim()
          : null
        : draft.status_reason,
    };
    await onSave(draft.id, patch, {
      previous: task,
      reason: statusChanged && STATUS_REQUIRES_REASON.includes(draft.status) ? reason.trim() : null,
    });
    setSaving(false);
    const fresh = await fetchActivity(draft.id);
    setActivity(fresh);
    setReason("");
  };

  const handleAddSubtask = async () => {
    const title = newSubtask.trim();
    if (!title) return;
    await onAddSubtask(task.id, title);
    setNewSubtask("");
    const fresh = await fetchActivity(task.id);
    setActivity(fresh);
  };

  const handleToggleSubtask = async (sub: Subtask) => {
    await onToggleSubtask(sub);
    const fresh = await fetchActivity(task.id);
    setActivity(fresh);
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    await onUpdateSubtask(editingId, editingTitle.trim());
    setEditingId(null);
    const fresh = await fetchActivity(task.id);
    setActivity(fresh);
  };

  const handleSuggestOkr = async () => {
    setSuggesting(true);
    setSuggestion(null);
    try {
      const { data, error } = await supabase.functions.invoke("suggest-okr", {
        body: { title: draft.title, description: draft.description },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setSuggestion(data);
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to suggest OKR");
    } finally {
      setSuggesting(false);
    }
  };

  const applySuggestion = () => {
    if (!suggestion) return;
    setDraft({ ...draft, okr_id: suggestion.okr_id, kr_id: suggestion.kr_id });
  };

  const selectedOkr = findOkr(draft.okr_id);

  const fieldLabel = (f: string) =>
    ({
      status: "Status",
      notes: "Note",
      due_date: "Due date",
      title: "Title",
      description: "Description",
      assignee_id: "Assignee",
      created: "Created",
      progress: "Progress",
      subtask_added: "Subtask added",
      subtask_removed: "Subtask removed",
      subtask_edited: "Subtask edited",
      subtask_checked: "Subtask checked",
      subtask_unchecked: "Subtask unchecked",
      assignee_added: "Assignee added",
      assignee_removed: "Assignee removed",
    } as Record<string, string>)[f] ?? f;

  const profileName = (id: string | null) =>
    id ? profileMap[id]?.full_name ?? profileMap[id]?.email ?? "Unknown" : "Unknown";

  const renderValue = (field: string, value: string | null) => {
    if (value == null || value === "") return <span className="italic text-muted-foreground">empty</span>;
    if (field === "status") return STATUS_LABELS[value as TaskStatus] ?? value;
    if (field === "assignee_id") return profileName(value);
    if (field === "progress") return `${value}%`;
    if (field === "due_date") {
      try { return format(parseISO(value), "MMM d, yyyy"); } catch { return value; }
    }
    return value.length > 80 ? value.slice(0, 80) + "…" : value;
  };

  const isSubtaskEvent = (f: string) => f.startsWith("subtask_");
  const isAssigneeEvent = (f: string) => f === "assignee_added" || f === "assignee_removed";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-lg w-full overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Task details</SheetTitle>
        </SheetHeader>

        <div className="space-y-5 mt-6">
          {readOnly && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground p-2.5 rounded-lg bg-muted">
              <Lock className="w-3.5 h-3.5" />
              You can view this task but only the assignee or creator can edit it.
            </div>
          )}
          <div className="space-y-2">
            <Label>Title</Label>
            <Input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              disabled={!canEditAll}
            />
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              rows={3}
              value={draft.description ?? ""}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              disabled={!canEditAll}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={draft.status}
                onValueChange={(v) => setDraft({ ...draft, status: v as TaskStatus })}
                disabled={!canEditAssignee}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Due date</Label>
              <Input
                type="date"
                value={draft.due_date ? draft.due_date.slice(0, 10) : ""}
                onChange={(e) => setDraft({ ...draft, due_date: e.target.value || null })}
                disabled={!canEditAll}
              />
            </div>
          </div>

          {draft.status === "in_progress" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Progress</Label>
                <span className="text-sm font-medium text-primary">{draft.progress ?? 0}%</span>
              </div>
              <Slider
                value={[draft.progress ?? 0]}
                min={0}
                max={100}
                step={5}
                onValueChange={(v) => setDraft({ ...draft, progress: v[0] })}
                disabled={!canEditAssignee}
              />
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${draft.progress ?? 0}%` }}
                />
              </div>
            </div>
          )}

          {reasonRequired && (
            <div className="space-y-2 p-3 rounded-lg bg-warning/10 border border-warning/30">
              <Label className="text-foreground">
                Reason for {STATUS_LABELS[draft.status].toLowerCase()} <span className="text-destructive">*</span>
              </Label>
              <Textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={`Why is this task being marked as ${STATUS_LABELS[draft.status].toLowerCase()}?`}
                autoFocus
              />
            </div>
          )}

          {!statusChanged && draft.status_reason && STATUS_REQUIRES_REASON.includes(draft.status) && (
            <div className="text-xs text-muted-foreground p-3 rounded-lg bg-muted">
              <span className="font-medium text-foreground">Reason:</span> {draft.status_reason}
            </div>
          )}

          <div className="space-y-2">
            <Label>Assignees <span className="text-xs text-muted-foreground font-normal">(up to 3)</span></Label>
            <AssigneePicker
              profiles={profiles}
              value={draft.assignee_ids ?? []}
              onChange={(ids) => setDraft({ ...draft, assignee_ids: ids, assignee_id: ids[0] ?? null })}
              disabled={!canEditAll}
            />
          </div>

          {/* OKR Alignment */}
          <div className="space-y-3 pt-2 border-t">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-semibold">OKR Alignment</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleSuggestOkr}
                disabled={suggesting || !draft.title?.trim() || !canEditAll}
              >
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                {suggesting ? "Thinking…" : "Suggest OKR"}
              </Button>
            </div>

            {suggestion && (
              <div className="rounded-lg border p-3 bg-muted/40 space-y-2">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span
                    className="px-2 py-0.5 rounded-full text-white font-medium"
                    style={{ backgroundColor: findOkr(suggestion.okr_id)?.color ?? "#888" }}
                  >
                    {findOkr(suggestion.okr_id)?.label ?? suggestion.okr_id}
                  </span>
                  <span className="text-muted-foreground">›</span>
                  <span className="font-medium">
                    {findOkr(suggestion.okr_id)?.krs.find((k) => k.id === suggestion.kr_id)?.label ?? suggestion.kr_id}
                  </span>
                  <span className="ml-auto text-[10px] uppercase tracking-wide text-muted-foreground">
                    {suggestion.confidence} confidence
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{suggestion.explanation}</p>
                {canEditAll && (
                  <Button type="button" size="sm" variant="secondary" onClick={applySuggestion}>
                    Apply suggestion
                  </Button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">OKR</Label>
                <Select
                  value={draft.okr_id ?? "none"}
                  onValueChange={(v) =>
                    setDraft({ ...draft, okr_id: v === "none" ? null : v, kr_id: null })
                  }
                  disabled={!canEditAll}
                >
                  <SelectTrigger><SelectValue placeholder="Select OKR" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— None —</SelectItem>
                    {OKRS.map((o) => (
                      <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Key Result</Label>
                <Select
                  value={draft.kr_id ?? "none"}
                  onValueChange={(v) => setDraft({ ...draft, kr_id: v === "none" ? null : v })}
                  disabled={!canEditAll || !selectedOkr}
                >
                  <SelectTrigger><SelectValue placeholder="Select KR" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— None —</SelectItem>
                    {selectedOkr?.krs.map((k) => (
                      <SelectItem key={k.id} value={k.id}>{k.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Note</Label>
            <Textarea
              rows={4}
              value={draft.notes ?? ""}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="Add a note..."
              disabled={!canEditAssignee}
            />
          </div>

          {/* Subtasks */}
          <div className="space-y-2 pt-2 border-t">
            <div className="flex items-center justify-between">
              <Label>Subtasks</Label>
              {taskSubtasks.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  {taskSubtasks.filter((s) => s.done).length}/{taskSubtasks.length} done
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              {taskSubtasks.map((s) => (
                <div key={s.id} className="flex items-center gap-2 group">
                  <Checkbox
                    checked={s.done}
                    onCheckedChange={() => handleToggleSubtask(s)}
                  />
                  {editingId === s.id ? (
                    <>
                      <Input
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleSaveEdit()}
                        autoFocus
                        className="h-8"
                      />
                      <Button size="sm" variant="ghost" onClick={handleSaveEdit}>Save</Button>
                    </>
                  ) : (
                    <>
                      <span
                        className={`flex-1 text-sm ${s.done ? "line-through text-muted-foreground" : ""} ${
                          canManageSubtasks ? "cursor-pointer" : ""
                        }`}
                        onClick={() => {
                          if (canManageSubtasks) {
                            setEditingId(s.id);
                            setEditingTitle(s.title);
                          }
                        }}
                      >
                        {s.title}
                      </span>
                      {canManageSubtasks && (
                        <button
                          onClick={() => onDeleteSubtask(s.id)}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition"
                          aria-label="Delete subtask"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              ))}
              {taskSubtasks.length === 0 && (
                <p className="text-xs text-muted-foreground italic">No subtasks yet.</p>
              )}
            </div>
            {canManageSubtasks ? (
              <div className="flex gap-2 pt-1">
                <Input
                  placeholder="Add a subtask..."
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddSubtask()}
                  className="h-8"
                />
                <Button size="sm" variant="outline" onClick={handleAddSubtask}>
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground italic pt-1">
                Only the assignee or task creator can manage subtasks.
              </p>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handleSave}
              disabled={!canSave || saving || !canEditAssignee}
              className="flex-1"
            >
              {saving ? "Saving…" : "Save changes"}
            </Button>
            {canEditAll && (
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => { onDelete(draft.id); onOpenChange(false); }}
                title="Delete task"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>

          <div className="pt-4 border-t">
            <div className="flex items-center gap-2 mb-3">
              <History className="w-4 h-4 text-muted-foreground" />
              <h4 className="text-sm font-semibold">Activity</h4>
            </div>
            {activity.length === 0 ? (
              <p className="text-xs text-muted-foreground">No activity yet.</p>
            ) : (
              <ol className="space-y-3 relative before:content-[''] before:absolute before:left-[11px] before:top-1 before:bottom-1 before:w-px before:bg-border">
                {activity.map((a) => {
                  const who = a.user_id ? profileMap[a.user_id] : null;
                  return (
                    <li key={a.id} className="flex gap-3 relative">
                      <div className="shrink-0 z-10">
                        {who ? (
                          <UserAvatar profile={who} size="sm" />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-muted" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 text-xs">
                        <div className="text-foreground">
                          <span className="font-medium">
                            {who?.full_name ?? who?.email ?? "Someone"}
                          </span>{" "}
                          {a.field === "created" ? (
                            <>created the task</>
                          ) : isSubtaskEvent(a.field) ? (
                            <>
                              {fieldLabel(a.field).toLowerCase()}:{" "}
                              <span className="font-medium">
                                {a.new_value ?? a.old_value}
                              </span>
                            </>
                          ) : isAssigneeEvent(a.field) ? (
                            <>
                              {a.field === "assignee_added" ? "added" : "removed"} assignee{" "}
                              <span className="font-medium">
                                {profileName(a.new_value ?? a.old_value)}
                              </span>
                            </>
                          ) : (
                            <>
                              changed <span className="font-medium">{fieldLabel(a.field)}</span> from{" "}
                              {renderValue(a.field, a.old_value)} to {renderValue(a.field, a.new_value)}
                            </>
                          )}
                        </div>
                        {a.reason && (
                          <div className="mt-1 text-muted-foreground italic">"{a.reason}"</div>
                        )}
                        <div className="text-muted-foreground mt-0.5">
                          {format(parseISO(a.created_at), "MMM d, yyyy 'at' h:mm a")}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
