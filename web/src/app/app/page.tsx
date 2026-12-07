import type { Metadata } from "next";
import Dashboard from "@/components/app/screens/Dashboard";
import { AppGate } from "@/components/app/AppShell";
import { HomeSkeleton } from "@/components/app/skeletons";

export const metadata: Metadata = { title: "Home" };

export default function DashboardPage() {
  return (
    <AppGate skeleton={<HomeSkeleton />}>
      <Dashboard />
    </AppGate>
  );
}
