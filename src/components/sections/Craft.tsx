"use client";

import { useRef } from "react";
import { Scene } from "@/components/Scene";
import { StillImage } from "@/components/StillImage";
import { craft } from "@/content/site";
import { useSceneStep } from "@/lib/use-scene";

export function Craft({ live }: { live: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const active = useSceneStep(scene, live, craft.steps.length);

  return (
    <Scene
      ref={scene}
      scene="craft"
      label={craft.heading}
      front={
        <div className="craft">
          <h2>{craft.heading}</h2>
          <StillImage file="silk-loom" />
          <ol>
            {craft.steps.map((step, index) => (
              <li key={step.id} data-active={!live || index === active || undefined} data-done={index < active || undefined}>
                <h3>{step.name}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      }
    />
  );
}
