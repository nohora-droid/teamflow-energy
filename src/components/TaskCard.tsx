import { Check, Calendar, ListChecks } from "lucide-react";
import { Card } from "@/components/ui/card";
import { UserAvatar } from "./UserAvatar";
import { dueClass, formatDue, getDueState } from "@/lib/taskUtils";
import { getAssigneeIds, STATUS_LABELS, type Profile, type Subtask, type Task, type TaskStatus } from "@/lib/supabase";
import { findOkr } from "@/lib/okrs";
import { cn } from "@/lib/utils";

const STATUS_BADGE: Record<TaskStatus, { className: string; style?: React.CSSProperties }> = {
  todo: { className: "bg-muted text-muted-foreground" },
  in_progress: { className: "text-white", style: { backgroundColor: "#6C63FF" } },
  done: { className: "text-white", style: { backgroundColor: "#2DD4BF" } },
  cancelled: { className: "text-white", style: { backgroundColor: "hsl(var(--destructive))" } },
  suspended: { className: "text-white", style: { backgroundColor: "hsl(var(--warning))" } },
};

interface Props {
  task: Task;
  assignee?: Profile;
  assignees?: Profile[];
  subtasks?: Subtask[];
  onClick: () => void;
  onComplete: () => void;
  canComplete?: boolean;
}

export function TaskCard({ task, assignee, assignees, subtasks = [], onClick, onComplete, canComplete = true }: Props) {
  const due = getDueState(task.due_date);
  const done = task.status === "done";
  const inProgress = task.status === "in_progress";
  const progress = Math.max(0, Math.min(100, task.progress ?? 0));
  const totalSubs = subtasks.length;
  const resolvedAssignees: Profile[] = assignees && assignees.length > 0
    ? assignees
    : assignee
      ? [assignee]
      : [];
  const doneSubs = subtasks.filter((s) => s.done).length;

  return (
    <Card
      onClick={onClick}
      className="group p-4 cursor-pointer hover:shadow-[var(--shadow-elevated)] transition-all hover:-translate-y-0.5 border-border/60"
    >
      <div className="flex items-start gap-3">
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (canComplete) onComplete();
          }}
          disabled={!canComplete}
          className={cn(
            "mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center transition shrink-0",
            done
              ? "bg-accent border-accent text-accent-foreground"
              : "border-border hover:border-primary",
            !canComplete && "opacity-40 cursor-not-allowed hover:border-border",
          )}
          aria-label="Mark complete"
          title={canComplete ? "Mark complete" : "Only the assignee or creator can change status"}
        >
          {done && <Check className="w-3 h-3" strokeWidth={3} />}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-2">
            <p
              className={cn(
                "text-sm font-medium leading-snug flex-1",
                done ? "line-through text-muted-foreground" : "text-foreground",
              )}
            >
              {task.title}
            </p>
            <span
              className={cn(
                "text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 uppercase tracking-wide",
                STATUS_BADGE[task.status].className,
              )}
              style={STATUS_BADGE[task.status].style}
            >
              {STATUS_LABELS[task.status]}
            </span>
          </div>

          {task.description && (
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{task.description}</p>
          )}

          {inProgress && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                <span>Progress</span>
                <span className="font-medium text-foreground">{progress}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 mt-3 flex-wrap">
            {(() => {
              const okr = findOkr(task.okr_id);
              if (!okr) return null;
              return (
                <span
                  className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full text-white uppercase tracking-wide"
                  style={{ backgroundColor: okr.color }}
                  title={okr.label}
                >
                  {okr.label}
                </span>
              );
            })()}
            {task.due_date && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full",
                  dueClass(due),
                )}
              >
                <Calendar className="w-3 h-3" />
                {formatDue(task.due_date)}
              </span>
            )}
            {totalSubs > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-accent/15 text-accent-foreground" style={{ color: "hsl(var(--accent))" }}>
                <ListChecks className="w-3 h-3" />
                {doneSubs}/{totalSubs} subtasks done
              </span>
            )}
            <div className="ml-auto flex -space-x-1.5">
              {resolvedAssignees.slice(0, 3).map((p) => (
                <div key={p.id} className="ring-2 ring-background rounded-full">
                  <UserAvatar profile={p} size="sm" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
