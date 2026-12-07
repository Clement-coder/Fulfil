import type { Metadata } from "next";
import SettingsScreen from "@/components/app/screens/Settings";
import { AppGate } from "@/components/app/AppShell";
import { SettingsSkeleton } from "@/components/app/skeletons";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <AppGate skeleton={<SettingsSkeleton />}>
      <SettingsScreen />
    </AppGate>
  );
}
