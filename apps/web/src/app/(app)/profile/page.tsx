import { store } from "@/server/store";
import { PageHeader } from "@/components/layout/page-header";
import { ProfileManager } from "@/components/profile/profile-manager";
import { ImportCvCard } from "@/components/profile/import-cv-card";

export default async function ProfilePage() {
  const profile = await store.getProfile();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Master profile"
        description="Everything the AI tailors from. Edit any detail by hand, or re-import from your CV."
      />
      <ImportCvCard />
      <ProfileManager initial={profile} />
    </div>
  );
}
