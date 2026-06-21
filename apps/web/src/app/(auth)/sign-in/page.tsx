"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Crosshair, Loader2, Github } from "lucide-react";
import { toast } from "sonner";
import { publicConfig } from "@/lib/public-config";
import { createSupabaseBrowserClient } from "@/lib/auth/supabase-browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

type OAuthProvider = "google" | "github" | "linkedin_oidc";

export default function SignInPage() {
  const router = useRouter();
  const [mode, setMode] = React.useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [pending, setPending] = React.useState(false);

  const demo = !publicConfig.hasSupabase;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } =
        mode === "sign-in"
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({ email, password });
      if (error) throw error;
      if (mode === "sign-up") toast.success("Account created — check your email if confirmation is on.");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setPending(false);
    }
  }

  async function oauth(provider: OAuthProvider) {
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Couldn't start ${provider} sign-in`);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-b from-accent/40 to-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Crosshair className="size-6" />
          </div>
          <h1 className="mt-3 text-xl font-semibold">Welcome to Job Hunter</h1>
          <p className="text-sm text-muted-foreground">AI applications on autopilot</p>
        </div>

        <Card>
          <CardContent className="pt-6">
            {demo ? (
              <div className="space-y-4 text-center">
                <p className="text-sm text-muted-foreground">
                  Running in <span className="font-medium text-foreground">demo mode</span> — no sign-in needed. Connect
                  Supabase to enable real accounts (see <code className="rounded bg-muted px-1">docs/SETUP.md</code>).
                </p>
                <Button asChild className="w-full">
                  <Link href="/dashboard">Enter the app</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* OAuth */}
                <div className="grid gap-2">
                  <Button variant="outline" className="w-full gap-2" onClick={() => oauth("google")}>
                    <GoogleIcon /> Continue with Google
                  </Button>
                  <Button variant="outline" className="w-full gap-2" onClick={() => oauth("linkedin_oidc")}>
                    <LinkedInIcon /> Continue with LinkedIn
                  </Button>
                  <Button variant="outline" className="w-full gap-2" onClick={() => oauth("github")}>
                    <Github className="size-4" /> Continue with GitHub
                  </Button>
                </div>

                <div className="relative py-1 text-center">
                  <span className="relative z-10 bg-card px-2 text-xs text-muted-foreground">or with email</span>
                  <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
                </div>

                <form onSubmit={onSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="password">Password</Label>
                    <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
                  </div>
                  <Button type="submit" className="w-full gap-2" disabled={pending}>
                    {pending ? <Loader2 className="size-4 animate-spin" /> : null}
                    {mode === "sign-in" ? "Sign in" : "Create account"}
                  </Button>
                  <button
                    type="button"
                    className="w-full text-center text-sm text-muted-foreground hover:text-foreground"
                    onClick={() => setMode(mode === "sign-in" ? "sign-up" : "sign-in")}
                  >
                    {mode === "sign-in" ? "No account? Sign up" : "Have an account? Sign in"}
                  </button>
                </form>
              </div>
            )}
          </CardContent>
        </Card>
        {!demo && (
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Enable Google / LinkedIn / GitHub providers in your Supabase dashboard for the social buttons to work.
          </p>
        )}
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.15-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.85 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.67-2.84Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.67 2.84C6.71 7.3 9.14 5.38 12 5.38Z" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" fill="#0A66C2" aria-hidden="true">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29ZM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}
