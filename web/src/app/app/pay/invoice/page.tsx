import type { Metadata } from "next";
import InvoicePayScreen from "@/components/app/screens/InvoicePay";
import { AppGate } from "@/components/app/AppShell";
import { InvoiceSkeleton } from "@/components/app/skeletons";

export const metadata: Metadata = { title: "Pay an invoice" };

export default function InvoicePayPage() {
  return (
    <AppGate skeleton={<InvoiceSkeleton />}>
      <InvoicePayScreen />
    </AppGate>
  );
}
