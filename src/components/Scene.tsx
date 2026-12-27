import type { ReactNode, Ref } from "react";
import type { SectionId } from "@/lib/silk-director";

interface SceneProps {
  readonly scene: SectionId;
  /** Link target, when the section can be reached from the menu. */
  readonly id?: string;
  readonly label: string;
  readonly ref?: Ref<HTMLElement>;
  /** In front of the silk. */
  readonly front: ReactNode;
  /** Behind the silk. */
  readonly back?: ReactNode;
  readonly children?: ReactNode;
}

/** One stop on the cloth's journey: the silk hangs between its two layers. */
export function Scene({ scene, id, label, ref, front, back, children }: SceneProps) {
  return (
    <section ref={ref} id={id} data-scene={scene} className={`scene scene-${scene}`} aria-label={label} tabIndex={-1}>
      <div className="scene-front">{front}</div>
      {back && <div className="scene-back">{back}</div>}
      {children}
    </section>
  );
}
