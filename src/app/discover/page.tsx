import type { Metadata } from "next";
import { DiscoverView } from "@/components/DiscoverView";
import { SignedIn } from "@/components/SignedIn";

export const metadata: Metadata = { title: "Discover · Movie Tracker" };

export default function DiscoverPage() {
  return (
    <SignedIn>
      <DiscoverView />
    </SignedIn>
  );
}
