import { Suspense } from "react";
import { SignedIn } from "@/components/SignedIn";
import { TitleView } from "@/components/TitleView";

export default function TitlePage() {
  return (
    <SignedIn>
      {/* The title id comes from the URL, which is only known per request. */}
      <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-surface" />}>
        <TitleView />
      </Suspense>
    </SignedIn>
  );
}
