"use client";

import { useRef } from "react";
import { Scene } from "@/components/Scene";
import { StillImage } from "@/components/StillImage";
import { anatomy } from "@/content/site";
import { scrollToStep } from "@/lib/scroll";
import { useSceneStep } from "@/lib/use-scene";

type Part = (typeof anatomy.parts)[number]["id"];

/** A saree laid flat, to scale: about 5.5 m by 1.1 m. The part being shown is filled in. */
function SareeMap({ active }: { active?: Part }) {
  return (
    <svg className="saree-map" viewBox="0 0 330 66" aria-hidden="true">
      <rect x="1" y="1" width="328" height="64" />
      <path d="M1 9H329M1 57H329M60 1V65" />
      <rect data-part="pallu" data-on={active === "pallu" || undefined} x="1" y="1" width="59" height="64" />
      <rect data-part="body" data-on={active === "body" || undefined} x="60" y="9" width="269" height="48" />
      <path data-part="border" data-on={active === "border" || undefined} d="M60 1H329V9H60ZM60 57H329V65H60Z" />
    </svg>
  );
}

export function Anatomy({ live }: { live: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const active = useSceneStep(scene, live, anatomy.parts.length);
  const goTo = (step: number) => scene.current && scrollToStep(scene.current, step, anatomy.parts.length);

  return (
    <Scene
      ref={scene}
      scene="anatomy"
      id="anatomy"
      label={anatomy.heading}
      front={
        <>
          <div className="shade" aria-hidden="true" />
          <div className="anatomy">
            <h2>{anatomy.heading}</h2>
            <StillImage file="silk-border" />
            <SareeMap active={live ? anatomy.parts[active].id : undefined} />
            <ul className="anatomy-parts">
              {anatomy.parts.map((part, index) => (
                <li key={part.id} data-active={!live || index === active || undefined}>
                  <h3>
                    {live ? (
                      <button type="button" aria-current={index === active || undefined} onClick={() => goTo(index)}>
                        {part.name}
                      </button>
                    ) : (
                      part.name
                    )}
                  </h3>
                  <p>{part.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </>
      }
    />
  );
}
