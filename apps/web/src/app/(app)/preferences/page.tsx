import { store } from "@/server/store";
import { PageHeader } from "@/components/layout/page-header";
import { PreferencesPanel } from "@/components/preferences/preferences-panel";

export default async function PreferencesPage() {
  const [preferences, stretchPolicy, suggestions] = await Promise.all([
    store.getPreferences(),
    store.getStretchPolicy(),
    store.listSuggestions(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Preferences" description="Tune what you target and how aggressively your CV adapts. Options grow as the system learns." />
      <PreferencesPanel preferences={preferences} stretchPolicy={stretchPolicy} suggestions={suggestions} />
    </div>
  );
}
