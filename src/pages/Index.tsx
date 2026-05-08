import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useTasks } from "@/hooks/useTasks";
import { TaskCard } from "@/components/TaskCard";
import { SummaryDashboard } from "@/components/SummaryDashboard";
import { TaskSidePanel } from "@/components/TaskSidePanel";
import { QuickAddDialog } from "@/components/QuickAddDialog";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { getTaskPermissions } from "@/lib/taskUtils";
import { getAssigneeIds } from "@/lib/supabase";
import { CheckCircle2, ChevronDown, LogOut, Plus } from "lucide-react";
import type { Profile, Task, TaskStatus } from "@/lib/supabase";

const COLUMNS: { key: TaskStatus; title: string; tone: string }[] = [
  { key: "todo", title: "To do", tone: "bg-muted-foreground" },
  { key: "in_progress", title: "In progress", tone: "bg-primary" },
  { key: "done", title: "Done", tone: "bg-accent" },
  { key: "suspended", title: "Suspended", tone: "bg-warning" },
  { key: "cancelled", title: "Cancelled", tone: "bg-destructive" },
];



export default function Index() {
  const { user, loading: authLoading, signOut } = useAuth();
  const {
    tasks, profiles, subtasks, loading,
    createTask, updateTask, setStatus, deleteTask, fetchActivity,
    addSubtask, toggleSubtask, updateSubtask, deleteSubtask,
  } = useTasks();
  const [openTask, setOpenTask] = useState<Task | null>(null);
  const [quickAdd, setQuickAdd] = useState(false);

  const profileMap = useMemo(
    () => Object.fromEntries(profiles.map((p) => [p.id, p])),
    [profiles],
  );

  if (authLoading) return null;
  if (!user) return <Navigate to="/auth" replace />;

  const me = profileMap[user.id];
  const myTasks = tasks.filter((t) => getAssigneeIds(t).includes(user.id));
  const selectedTask = openTask ? tasks.find((t) => t.id === openTask.id) ?? openTask : null;

  const byDueDate = (a: Task, b: Task) => {
    if (!a.due_date && !b.due_date) return 0;
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
  };
  const grouped: Record<TaskStatus, Task[]> = {
    todo: tasks.filter((t) => t.status === "todo").sort(byDueDate),
    in_progress: tasks.filter((t) => t.status === "in_progress").sort(byDueDate),
    done: tasks.filter((t) => t.status === "done").sort(byDueDate),
    cancelled: tasks.filter((t) => t.status === "cancelled").sort(byDueDate),
    suspended: tasks.filter((t) => t.status === "suspended").sort(byDueDate),
  };

  const toggleDone = (t: Task) =>
    setStatus(t.id, t.status === "done" ? "todo" : "done");

  return (
    <div className="min-h-screen bg-surface">
      {/* Header */}
      <header className="bg-background border-b sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-primary-foreground" />
            </div>
            <h1 className="font-semibold text-lg">Tasky</h1>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <div className="hidden sm:flex -space-x-2">
              {profiles.slice(0, 6).map((p) => (
                <UserAvatar key={p.id} profile={p} size="sm" />
              ))}
            </div>
            {me && <UserAvatar profile={me} size="md" />}
            <Button variant="ghost" size="icon" onClick={signOut} title="Sign out">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-semibold">
              Hey {me?.full_name?.split(" ")[0] ?? "there"} 👋
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {myTasks.filter((t) => t.status !== "done").length} tasks open for you
            </p>
          </div>
          <Button onClick={() => setQuickAdd(true)} className="shadow-[var(--shadow-elevated)]">
            <Plus className="w-4 h-4 mr-1.5" /> New task
          </Button>
        </div>

        <Tabs defaultValue="summary">
          <TabsList>
            <TabsTrigger value="summary">Summary</TabsTrigger>
            <TabsTrigger value="mine">My tasks</TabsTrigger>
            <TabsTrigger value="board">Team board</TabsTrigger>
          </TabsList>

          <TabsContent value="summary" className="mt-6">
            <SummaryDashboard tasks={tasks} profiles={profiles} />
          </TabsContent>

          <TabsContent value="mine" className="mt-6">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : myTasks.length === 0 ? (
              <EmptyState onAdd={() => setQuickAdd(true)} message="Nothing on your plate. Add a task to get started." />
            ) : (
              (() => {
                const activeMine = myTasks.filter((t) => t.status === "todo" || t.status === "in_progress");
                const closedMine = myTasks.filter((t) => t.status === "cancelled" || t.status === "suspended");
                return (
                  <div className="space-y-8">
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {activeMine.map((t) => (
                        <TaskCard
                          key={t.id}
                          task={t}
                          assignees={getAssigneeIds(t).map((id) => profileMap[id]).filter(Boolean) as Profile[]}
                          subtasks={subtasks.filter((s) => s.task_id === t.id)}
                          onClick={() => setOpenTask(t)}
                          onComplete={() => toggleDone(t)}
                        />
                      ))}
                      {activeMine.length === 0 && (
                        <p className="text-sm text-muted-foreground col-span-full">No active tasks.</p>
                      )}
                    </div>
                    {closedMine.length > 0 && (
                      <Collapsible>
                        <CollapsibleTrigger className="group flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition">
                          <ChevronDown className="w-4 h-4 transition-transform group-data-[state=closed]:-rotate-90" />
                          Closed tasks
                          <span className="text-xs">({closedMine.length})</span>
                        </CollapsibleTrigger>
                        <CollapsibleContent className="mt-3">
                          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {closedMine.map((t) => (
                              <TaskCard
                                key={t.id}
                                task={t}
                                assignees={getAssigneeIds(t).map((id) => profileMap[id]).filter(Boolean) as Profile[]}
                                subtasks={subtasks.filter((s) => s.task_id === t.id)}
                                onClick={() => setOpenTask(t)}
                                onComplete={() => toggleDone(t)}
                              />
                            ))}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    )}
                  </div>
                );
              })()
            )}
          </TabsContent>

          <TabsContent value="board" className="mt-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {COLUMNS.map((col) => (
                <div key={col.key} className="bg-background rounded-xl border p-3 min-h-[200px]">
                  <div className="flex items-center gap-2 mb-3 px-1">
                    <span className={`w-2 h-2 rounded-full ${col.tone}`} />
                    <h3 className="text-sm font-semibold">{col.title}</h3>
                    <span className="text-xs text-muted-foreground ml-auto">
                      {grouped[col.key].length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {grouped[col.key].map((t) => (
                      <TaskCard
                        key={t.id}
                        task={t}
                        assignees={getAssigneeIds(t).map((id) => profileMap[id]).filter(Boolean) as Profile[]}
                        subtasks={subtasks.filter((s) => s.task_id === t.id)}
                        onClick={() => setOpenTask(t)}
                        onComplete={() => toggleDone(t)}
                        canComplete={getTaskPermissions(t, user).canEditAssignee}
                      />
                    ))}
                    {grouped[col.key].length === 0 && (
                      <p className="text-xs text-muted-foreground px-2 py-4 text-center">No tasks</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* Floating quick-add */}
      <button
        onClick={() => setQuickAdd(true)}
        className="md:hidden fixed bottom-6 right-6 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-elevated)] flex items-center justify-center hover:scale-105 transition"
        aria-label="Add task"
      >
        <Plus className="w-6 h-6" />
      </button>

      <QuickAddDialog
        open={quickAdd}
        onOpenChange={setQuickAdd}
        profiles={profiles}
        currentUserId={user.id}
        onCreate={createTask}
      />

      <TaskSidePanel
        task={selectedTask}
        profiles={profiles}
        subtasks={subtasks}
        open={!!selectedTask}
        onOpenChange={(o) => !o && setOpenTask(null)}
        onSave={updateTask}
        onDelete={deleteTask}
        fetchActivity={fetchActivity}
        onAddSubtask={addSubtask}
        onToggleSubtask={toggleSubtask}
        onUpdateSubtask={updateSubtask}
        onDeleteSubtask={deleteSubtask}
      />
    </div>
  );
}

function EmptyState({ message, onAdd }: { message: string; onAdd: () => void }) {
  return (
    <div className="bg-background border border-dashed rounded-xl p-12 text-center">
      <p className="text-sm text-muted-foreground mb-4">{message}</p>
      <Button onClick={onAdd}><Plus className="w-4 h-4 mr-1.5" /> New task</Button>
    </div>
  );
}
