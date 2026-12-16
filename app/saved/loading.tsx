import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="flex flex-col gap-6" aria-busy="true">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-4 w-20" />
      </div>
      <Card className="gap-0 py-0">
        {[70, 55, 80].map((width) => (
          <div key={width} className="flex flex-col gap-2 border-b px-(--card-spacing) py-4 last:border-b-0">
            <Skeleton className="h-4.5" style={{ width: `${width}%` }} />
            <Skeleton className="h-3.5 w-[40%]" />
          </div>
        ))}
      </Card>
    </main>
  );
}
