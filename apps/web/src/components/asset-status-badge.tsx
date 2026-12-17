import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function AssetStatusBadge({ status, className }: { status: string; className?: string }) {
  const isMaintenance = status.includes("bảo trì");

  return (
    <Badge
      variant={isMaintenance ? "outline" : "secondary"}
      className={cn(isMaintenance && "border-amber-300 bg-amber-50 text-amber-700", className)}
    >
      {status}
    </Badge>
  );
}
