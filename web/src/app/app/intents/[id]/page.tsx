import type { Metadata } from "next";
import { Suspense } from "react";
import IntentDetail from "@/components/app/screens/IntentDetail";
import { AppGate } from "@/components/app/AppShell";
import { PaymentSkeleton } from "@/components/app/skeletons";

export const metadata: Metadata = { title: "Payment" };

// The id comes from the URL and the payment from the client, so the static shell shows its skeleton.
export default function PaymentPage() {
  return (
    <AppGate skeleton={<PaymentSkeleton />}>
      <Suspense fallback={<PaymentSkeleton />}>
        <IntentDetail />
      </Suspense>
    </AppGate>
  );
}
