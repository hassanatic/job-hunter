"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Crosshair, Plus, LogOut } from "lucide-react";
import { NAV_ITEMS } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOutAction } from "@/server/auth-actions";
import { ThemeToggle } from "./theme-toggle";
import { CommandMenu } from "./command-menu";

interface TopbarUser {
  fullName: string;
  email: string;
  isDemo: boolean;
}

function initials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "JH";
}

export function Topbar({ user }: { user: TopbarUser }) {
  const pathname = usePathname();
  const current = NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(i.href + "/"));

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur lg:px-6">
      <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
        <div className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
          <Crosshair className="size-4" />
        </div>
      </Link>

      <div className="min-w-0">
        <h1 className="truncate text-base font-semibold">{current?.label ?? "Job Hunter"}</h1>
        <p className="hidden truncate text-xs text-muted-foreground sm:block">
          {current?.description ?? "Applications on autopilot"}
        </p>
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <CommandMenu />
        <Button asChild size="sm" className="gap-1.5">
          <Link href="/jobs/new">
            <Plus className="size-4" />
            <span className="hidden sm:inline">Add job</span>
          </Link>
        </Button>
        <Button variant="ghost" size="icon" aria-label="Notifications">
          <Bell />
        </Button>
        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="ml-1 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Account menu">
              <Avatar className="size-8">
                <AvatarFallback>{initials(user.fullName)}</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>
              <div className="font-medium text-foreground">{user.fullName}</div>
              <div className="truncate text-xs">{user.email}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings">Settings</Link>
            </DropdownMenuItem>
            {!user.isDemo && (
              <form action={signOutAction}>
                <button type="submit" className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground">
                  <LogOut className="size-4" />
                  Sign out
                </button>
              </form>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
