import { Check, X, UserPlus } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/UserAvatar";
import { MAX_ASSIGNEES, type Profile } from "@/lib/supabase";
import { cn } from "@/lib/utils";

interface Props {
  profiles: Profile[];
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  max?: number;
}

export function AssigneePicker({ profiles, value, onChange, disabled, max = MAX_ASSIGNEES }: Props) {
  const profileMap = Object.fromEntries(profiles.map((p) => [p.id, p]));
  const selected = value.map((id) => profileMap[id]).filter(Boolean) as Profile[];

  const toggle = (id: string) => {
    if (value.includes(id)) {
      onChange(value.filter((v) => v !== id));
    } else {
      if (value.length >= max) return;
      onChange([...value, id]);
    }
  };

  const remove = (id: string) => onChange(value.filter((v) => v !== id));

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {selected.map((p) => (
        <span
          key={p.id}
          className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full bg-muted text-xs"
        >
          <UserAvatar profile={p} size="sm" />
          <span className="truncate max-w-[100px]">{p.full_name ?? p.email}</span>
          {!disabled && (
            <button
              type="button"
              onClick={() => remove(p.id)}
              className="text-muted-foreground hover:text-destructive"
              aria-label="Remove assignee"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </span>
      ))}

      {!disabled && value.length < max && (
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5">
              <UserPlus className="w-3.5 h-3.5" />
              {selected.length === 0 ? "Add assignee" : "Add"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="p-1 w-64" align="start">
            <div className="max-h-64 overflow-y-auto">
              {profiles.length === 0 && (
                <p className="text-xs text-muted-foreground p-2">No teammates.</p>
              )}
              {profiles.map((p) => {
                const checked = value.includes(p.id);
                const reachedMax = !checked && value.length >= max;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggle(p.id)}
                    disabled={reachedMax}
                    className={cn(
                      "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-sm hover:bg-muted transition",
                      reachedMax && "opacity-40 cursor-not-allowed",
                    )}
                  >
                    <UserAvatar profile={p} size="sm" />
                    <span className="flex-1 truncate">{p.full_name ?? p.email}</span>
                    {checked && <Check className="w-4 h-4 text-primary" />}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground px-2 py-1 border-t mt-1">
              {value.length}/{max} selected
            </p>
          </PopoverContent>
        </Popover>
      )}

      {selected.length === 0 && disabled && (
        <span className="text-xs text-muted-foreground italic">Unassigned</span>
      )}
    </div>
  );
}
