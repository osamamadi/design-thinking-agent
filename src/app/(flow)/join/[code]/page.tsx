import { Suspense } from "react";
import { he } from "@/i18n/he";
import { JoinLink } from "./JoinLink";

// /join/<code>: the link / QR a lecturer shares. The client part reads the segment with useParams,
// so it sits inside Suspense (cacheComponents: runtime params must not block the static shell).
export default function JoinLinkPage() {
  return (
    <Suspense fallback={<p role="status">{he.join.link.opening}</p>}>
      <JoinLink />
    </Suspense>
  );
}
