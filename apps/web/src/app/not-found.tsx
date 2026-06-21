import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Compass className="size-7" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold">Page not found</h1>
        <p className="mt-1 text-sm text-muted-foreground">That page doesn&apos;t exist or has moved.</p>
        <Button asChild className="mt-5"><Link href="/dashboard">Back to dashboard</Link></Button>
      </div>
    </div>
  );
}
