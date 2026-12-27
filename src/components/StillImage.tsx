import Image from "next/image";

/** A captured frame of the silk, for visitors who get the page without 3D. Hidden while the cloth is live. */
export function StillImage({ file }: { file: string }) {
  return (
    <div className="still-image" aria-hidden="true">
      <Image src={`/media/${file}.webp`} alt="" fill sizes="100vw" />
    </div>
  );
}
