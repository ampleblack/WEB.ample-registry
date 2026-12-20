import { Suspense } from "react";
import { GeoCoordinatesClient } from "../../../components/GeoCoordinatesClient";

export const instant = false;

export default function GeoCoordinatesPage() {
    return (
        <Suspense fallback={null}>
            <GeoCoordinatesClient />
        </Suspense>
    );
}
