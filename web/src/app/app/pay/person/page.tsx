import type { Metadata } from "next";
import SendToPersonScreen from "@/components/app/screens/SendToPerson";
import { AppGate } from "@/components/app/AppShell";
import { PaySkeleton } from "@/components/app/skeletons";

export const metadata: Metadata = { title: "Send to a person" };

export default function SendToPersonPage() {
  return (
    <AppGate skeleton={<PaySkeleton />}>
      <SendToPersonScreen />
    </AppGate>
  );
}
