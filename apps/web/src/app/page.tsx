import { redirect } from "next/navigation";

export default function Home() {
  // MVP: app opens straight to the dashboard. Auth/marketing land here later.
  redirect("/dashboard");
}
