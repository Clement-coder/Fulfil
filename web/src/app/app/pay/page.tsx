import type { Metadata } from "next";
import PayScreen from "@/components/app/screens/Pay";
import { AppGate } from "@/components/app/AppShell";
import { PaySkeleton } from "@/components/app/skeletons";

export const metadata: Metadata = { title: "Send a payment" };

export default function PayPage() {
  return (
    <AppGate skeleton={<PaySkeleton />}>
      <PayScreen />
    </AppGate>
  );
}
