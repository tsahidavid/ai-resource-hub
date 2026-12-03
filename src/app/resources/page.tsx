import { Suspense } from "react";
import { GridSkeleton } from "@/components/page";
import { ResourcesPage } from "@/components/views/resources-page";

export default function Page() {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <ResourcesPage />
    </Suspense>
  );
}
