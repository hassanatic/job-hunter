import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { getCurrentUser } from "@/lib/auth/current-user";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  // Configured-but-unauthenticated → middleware already redirects; this is a guard.
  if (!user) redirect("/sign-in");

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar user={{ fullName: user.fullName, email: user.email, isDemo: user.isDemo }} />
        <main className="flex-1 px-4 pb-24 pt-6 lg:px-6 lg:pb-10">
          <div className="mx-auto w-full max-w-7xl space-y-6">{children}</div>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
