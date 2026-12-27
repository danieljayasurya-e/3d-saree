"use client";

import { useRef } from "react";
import { Scene } from "@/components/Scene";
import { StillImage } from "@/components/StillImage";
import { weaves } from "@/content/site";
import { scrollToStep } from "@/lib/scroll";
import { useSceneStep } from "@/lib/use-scene";

export function Weaves({ live }: { live: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const active = useSceneStep(scene, live, weaves.length);
  const goTo = (step: number) => scene.current && scrollToStep(scene.current, step, weaves.length);

  return (
    <Scene
      ref={scene}
      scene="weaves"
      id="weaves"
      label="Weaves"
      front={
        <div className="weaves">
          <h2 className="weaves-title">Four towns, four ways to weave silk</h2>
          <ul>
            {weaves.map((weave, index) => (
              <li key={weave.id} data-active={!live || index === active || undefined}>
                <h3>
                  {live ? (
                    <button type="button" aria-current={index === active || undefined} onClick={() => goTo(index)}>
                      {weave.name}
                    </button>
                  ) : (
                    weave.name
                  )}
                </h3>
                <div className="weave-detail">
                  <div>
                    <p className="weave-place">{weave.place}</p>
                    <p>{weave.body}</p>
                  </div>
                </div>
                <StillImage file={`weave-${weave.id}`} />
              </li>
            ))}
          </ul>
        </div>
      }
    />
  );
}
