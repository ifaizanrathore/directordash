"use client";

import dynamic from "next/dynamic";

// Dynamically import your heavy component without SSR
const DirectorDash = dynamic(() => import("./DirectorDash"), { ssr: false });

export default function DirectorDashWrapper() {
  return <DirectorDash />;
}
