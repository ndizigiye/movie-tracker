import type { Metadata } from "next";
import { ServicesView } from "@/components/ServicesView";
import { SignedIn } from "@/components/SignedIn";

export const metadata: Metadata = { title: "My services · Movie Tracker" };

export default function ServicesPage() {
  return (
    <SignedIn>
      <ServicesView />
    </SignedIn>
  );
}
