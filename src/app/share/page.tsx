import { Suspense } from "react";
import { ShareView } from "@/components/views/share";

export default function Page() {
  return (
    <Suspense>
      <ShareView />
    </Suspense>
  );
}
