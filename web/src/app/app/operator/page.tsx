import type { Metadata } from "next";
import OperatorScreen from "@/components/app/screens/Operator";
import { AppGate } from "@/components/app/AppShell";
import { OperatorSkeleton } from "@/components/app/skeletons";

export const metadata: Metadata = { title: "Operator" };

export default function OperatorPage() {
  return (
    <AppGate skeleton={<OperatorSkeleton />}>
      <OperatorScreen />
    </AppGate>
  );
}
