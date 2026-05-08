import { avatarColor, initials } from "@/lib/taskUtils";
import type { Profile } from "@/lib/supabase";
import { cn } from "@/lib/utils";

interface Props {
  profile?: Profile | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function UserAvatar({ profile, size = "md", className }: Props) {
  const sizes = { sm: "w-6 h-6 text-[10px]", md: "w-8 h-8 text-xs", lg: "w-10 h-10 text-sm" };
  const id = profile?.id ?? "?";
  const name = profile?.full_name ?? profile?.email ?? "?";
  return (
    <div
      className={cn(
        "rounded-full flex items-center justify-center font-medium ring-2 ring-background",
        sizes[size],
        avatarColor(id),
        className,
      )}
      title={name}
    >
      {initials(name)}
    </div>
  );
}
