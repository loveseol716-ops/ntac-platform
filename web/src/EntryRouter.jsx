import { lazy, Suspense } from "react";
import { GROUP_TV_ENABLED } from "./groups/features.js";
const RunPreview = lazy(() => import("./RunPreview.jsx"));
const EntryGate = lazy(() => import("./EntryGate.jsx"));
const GroupDisplay = lazy(() => import("./groups/GroupDisplay.jsx"));
export default function EntryRouter() {
  const demo = new URLSearchParams(location.search).get("runDemo");
  const token = new URLSearchParams(location.hash.slice(1)).get("display");
  return (
    <Suspense fallback={<p className="center-state">화면을 불러오는 중…</p>}>
      {GROUP_TV_ENABLED && token ? (
        <GroupDisplay token={token} />
      ) : !token && !location.hash && ["season","home","stats","training","coach"].includes(demo) ? (
        <RunPreview initial={demo}/>
      ) : (
        <EntryGate />
      )}
    </Suspense>
  );
}
