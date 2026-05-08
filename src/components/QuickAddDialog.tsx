import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AssigneePicker } from "@/components/AssigneePicker";
import { MAX_ASSIGNEES, type Profile, type Task, type TaskStatus } from "@/lib/supabase";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  profiles: Profile[];
  currentUserId?: string;
  onCreate: (input: Partial<Task>) => Promise<void>;
}

export function QuickAddDialog({ open, onOpenChange, profiles, currentUserId, onCreate }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [dueDate, setDueDate] = useState("");
  const [assignees, setAssignees] = useState<string[]>(currentUserId ? [currentUserId] : []);

  const reset = () => {
    setTitle(""); setDescription(""); setStatus("todo"); setDueDate("");
    setAssignees(currentUserId ? [currentUserId] : []);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreate({
      title: title.trim(),
      description: description.trim() || null,
      status,
      due_date: dueDate || null,
      assignee_id: assignees[0] ?? null,
      assignee_ids: assignees.slice(0, MAX_ASSIGNEES),
    });
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>New task</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs to be done?" required />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todo">To do</SelectItem>
                  <SelectItem value="in_progress">In progress</SelectItem>
                  <SelectItem value="done">Done</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Due date</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Assignees <span className="text-xs text-muted-foreground font-normal">(up to {MAX_ASSIGNEES})</span></Label>
            <AssigneePicker profiles={profiles} value={assignees} onChange={setAssignees} />
          </div>
          <Button type="submit" className="w-full">Create task</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
