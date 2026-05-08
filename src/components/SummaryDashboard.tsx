import { useMemo, useState } from "react";
import { differenceInCalendarDays, parseISO, startOfWeek, endOfWeek, isWithinInterval, addDays, isToday, isTomorrow } from "date-fns";
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronDown, ListTodo } from "lucide-react";
import type { Task, Profile } from "@/lib/supabase";
import { getAssigneeIds, STATUS_LABELS } from "@/lib/supabase";
import { UserAvatar } from "@/components/UserAvatar";
import { formatDue } from "@/lib/taskUtils";
import { cn } from "@/lib/utils";

const PURPLE = "#6C63FF";
const MINT = "#2DD4BF";

const STATUS_BADGE: Record<string, string> = {
  todo: "bg-muted text-muted-foreground",
  in_progress: "text-white",
  done: "text-white",
  cancelled: "bg-destructive/15 text-destructive",
  suspended: "bg-warning/15 text-warning",
};

const ACTIVE_STATUSES = new Set(["todo", "in_progress"]);
const CLOSED_STATUSES = new Set(["done", "cancelled", "suspended"]);

interface Props {
  tasks: Task[];
  profiles: Profile[];
}

export function SummaryDashboard({ tasks, profiles }: Props) {
  const now = new Date();
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
  const next7End = addDays(now, 7);

  const stats = useMemo(() => {
    const open = tasks.filter((t) => ACTIVE_STATUSES.has(t.status));
    const dueThisWeek = tasks.filter(
      (t) =>
        t.due_date &&
        ACTIVE_STATUSES.has(t.status) &&
        isWithinInterval(parseISO(t.due_date), { start: weekStart, end: weekEnd }),
    );
    const overdue = tasks.filter(
      (t) =>
        t.due_date &&
        !CLOSED_STATUSES.has(t.status) &&
        differenceInCalendarDays(parseISO(t.due_date), now) < 0,
    );
    const completedThisWeek = tasks.filter(
      (t) =>
        t.status === "done" &&
        isWithinInterval(parseISO(t.updated_at), { start: weekStart, end: weekEnd }),
    );
    const upcoming = tasks
      .filter(
        (t) =>
          t.due_date &&
          ACTIVE_STATUSES.has(t.status) &&
          isWithinInterval(parseISO(t.due_date), { start: now, end: next7End }),
      )
      .sort((a, b) => parseISO(a.due_date!).getTime() - parseISO(b.due_date!).getTime());
    return { open, dueThisWeek, overdue, completedThisWeek, upcoming };
  }, [tasks]);

  const team = useMemo(() => {
    return profiles
      .map((p) => {
        const mine = tasks.filter((t) => getAssigneeIds(t).includes(p.id));
        const open = mine.filter((t) => ACTIVE_STATUSES.has(t.status)).length;
        const completedWeek = mine.filter(
          (t) =>
            t.status === "done" &&
            isWithinInterval(parseISO(t.updated_at), { start: weekStart, end: weekEnd }),
        ).length;
        const total = mine.length || 1;
        const doneAll = mine.filter((t) => t.status === "done").length;
        const pct = Math.round((doneAll / total) * 100);
        return { profile: p, open, completedWeek, pct, totalAssigned: mine.length };
      })
      .sort((a, b) => b.open - a.open);
  }, [profiles, tasks]);

  const profileMap = useMemo(
    () => Object.fromEntries(profiles.map((p) => [p.id, p])),
    [profiles],
  );

  return (
    <div className="space-y-6">
      {/* Overview cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <OverviewCard
          icon={<ListTodo className="w-4 h-4" />}
          label="Open tasks"
          value={stats.open.length}
          accent={PURPLE}
        />
        <OverviewCard
          icon={<CalendarDays className="w-4 h-4" />}
          label="Due this week"
          value={stats.dueThisWeek.length}
          accent="hsl(var(--warning))"
        />
        <OverviewCard
          icon={<AlertTriangle className="w-4 h-4" />}
          label="Overdue"
          value={stats.overdue.length}
          accent="hsl(var(--destructive))"
        />
        <OverviewCard
          icon={<CheckCircle2 className="w-4 h-4" />}
          label="Completed this week"
          value={stats.completedThisWeek.length}
          accent={MINT}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Team progress */}
        <TeamProgress team={team} tasks={tasks} />

        {/* Upcoming commitments */}
        <section className="bg-background rounded-xl border p-4">
          <h3 className="text-sm font-semibold mb-3">Upcoming (next 7 days)</h3>
          {stats.upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing due in the next week.</p>
          ) : (
            <ul className="divide-y">
              {stats.upcoming.map((t) => {
                const d = parseISO(t.due_date!);
                const today = isToday(d);
                const tomorrow = isTomorrow(d);
                return (
                  <li
                    key={t.id}
                    className={cn(
                      "py-2 px-2 -mx-2 rounded-md flex items-center gap-3",
                      today && "bg-destructive/10",
                      tomorrow && "bg-warning/10",
                    )}
                  >
                    <AssigneeStack ids={getAssigneeIds(t)} profileMap={profileMap} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm truncate">{t.title}</p>
                      <p
                        className={cn(
                          "text-xs font-medium",
                          today
                            ? "text-destructive"
                            : tomorrow
                            ? "text-warning"
                            : "text-muted-foreground",
                        )}
                      >
                        {formatDue(t.due_date)}
                      </p>
                    </div>
                    <StatusBadge status={t.status} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Overdue alerts */}
      <section className="bg-background rounded-xl border border-destructive/30 p-4">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-destructive" />
          Overdue alerts
        </h3>
        {stats.overdue.length === 0 ? (
          <p className="text-sm text-muted-foreground">All clear — no overdue tasks. 🎉</p>
        ) : (
          <ul className="divide-y">
            {stats.overdue.map((t) => {
              const days = Math.abs(differenceInCalendarDays(parseISO(t.due_date!), now));
              return (
                <li key={t.id} className="py-2 flex items-center gap-3">
                  <AssigneeStack ids={getAssigneeIds(t)} profileMap={profileMap} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm truncate">{t.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {getAssigneeIds(t).map((id) => profileMap[id]?.full_name).filter(Boolean).join(", ") || "Unassigned"}
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-2 py-1 rounded-md bg-destructive/10 text-destructive whitespace-nowrap">
                    {days}d overdue
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function OverviewCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  accent: string;
}) {
  return (
    <div
      className="bg-background rounded-xl border p-4 relative overflow-hidden"
      style={{ boxShadow: `inset 3px 0 0 ${accent}` }}
    >
      <div className="flex items-center gap-2 text-muted-foreground text-xs">
        <span style={{ color: accent }}>{icon}</span>
        {label}
      </div>
      <p className="mt-2 text-3xl font-semibold tabular-nums" style={{ color: accent }}>
        {value}
      </p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const style: React.CSSProperties =
    status === "in_progress"
      ? { backgroundColor: PURPLE }
      : status === "done"
      ? { backgroundColor: MINT }
      : {};
  return (
    <span
      className={cn("text-[10px] font-medium px-2 py-0.5 rounded-full", STATUS_BADGE[status])}
      style={style}
    >
      {STATUS_LABELS[status as keyof typeof STATUS_LABELS] ?? status}
    </span>
  );
}

interface TeamMember {
  profile: Profile;
  open: number;
  completedWeek: number;
  pct: number;
  totalAssigned: number;
}

function TeamProgress({ team, tasks }: { team: TeamMember[]; tasks: Task[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <section className="bg-background rounded-xl border p-4">
      <h3 className="text-sm font-semibold mb-3">Team progress</h3>
      {team.length === 0 ? (
        <p className="text-sm text-muted-foreground">No team members yet.</p>
      ) : (
        <div className="space-y-3">
          {team.map((m) => {
            const isOpen = expandedId === m.profile.id;
            const openTasks = tasks
              .filter((t) => getAssigneeIds(t).includes(m.profile.id) && ACTIVE_STATUSES.has(t.status))
              .sort((a, b) => {
                if (!a.due_date && !b.due_date) return 0;
                if (!a.due_date) return 1;
                if (!b.due_date) return -1;
                return parseISO(a.due_date).getTime() - parseISO(b.due_date).getTime();
              });
            return (
              <div key={m.profile.id}>
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : m.profile.id)}
                  className="w-full flex items-center gap-3 text-left rounded-md hover:bg-muted/40 -mx-2 px-2 py-1 transition"
                >
                  <UserAvatar profile={m.profile} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium truncate flex items-center gap-1">
                        {m.profile.full_name ?? m.profile.email ?? "Unknown"}
                        <ChevronDown
                          className={cn(
                            "w-3.5 h-3.5 text-muted-foreground transition-transform",
                            isOpen && "rotate-180",
                          )}
                        />
                      </p>
                      <p className="text-xs text-muted-foreground whitespace-nowrap">
                        {m.open} open · <span style={{ color: MINT }}>{m.completedWeek} done</span>
                      </p>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${m.pct}%`, backgroundColor: PURPLE }}
                      />
                    </div>
                  </div>
                </button>
                {isOpen && (
                  <div className="mt-2 ml-11 mr-1 rounded-md border bg-muted/30 p-2">
                    {openTasks.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-1">No open tasks.</p>
                    ) : (
                      <ul className="divide-y divide-border/60">
                        {openTasks.map((t) => (
                          <li key={t.id} className="py-1.5 flex items-center gap-2">
                            <span className="text-sm truncate flex-1">{t.title}</span>
                            {t.due_date && (
                              <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                                {formatDue(t.due_date)}
                              </span>
                            )}
                            <StatusBadge status={t.status} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function AssigneeStack({ ids, profileMap }: { ids: string[]; profileMap: Record<string, Profile> }) {
  const profs = ids.map((id) => profileMap[id]).filter(Boolean) as Profile[];
  if (profs.length === 0) {
    return <div className="w-6 h-6 rounded-full bg-muted shrink-0" />;
  }
  return (
    <div className="flex -space-x-1.5 shrink-0">
      {profs.slice(0, 3).map((p) => (
        <div key={p.id} className="ring-2 ring-background rounded-full">
          <UserAvatar profile={p} size="sm" />
        </div>
      ))}
    </div>
  );
}

