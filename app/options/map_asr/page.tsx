import { Suspense } from "react";
import { MapAsrClient } from "../../components/MapAsrClient";

export const instant = false;

export default function MapAsrPage() {
  return (
    <Suspense fallback={null}>
      <MapAsrClient />
    </Suspense>
  );
}
