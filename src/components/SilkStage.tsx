"use client";

import { Component, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { setSceneStatus } from "@/scene/scene-status";

const SilkScene = dynamic(() => import("@/scene/SilkScene"), { ssr: false });

/** A missing texture or a failed download must cost the 3D only, never the page. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    setSceneStatus("failed");
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function SilkStage() {
  return (
    <div className="silk-stage" aria-hidden="true">
      <SceneBoundary>
        <SilkScene />
      </SceneBoundary>
    </div>
  );
}
