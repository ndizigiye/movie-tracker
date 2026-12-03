import { SignedIn } from "@/components/SignedIn";
import { WatchlistView } from "@/components/WatchlistView";

export default function HomePage() {
  return (
    <SignedIn>
      <WatchlistView />
    </SignedIn>
  );
}
