import { useLoader } from "@react-three/fiber";
import { ImageBitmapLoader, LinearMipmapLinearFilter, Loader, NoColorSpace, SRGBColorSpace, Texture } from "three";

/** The address next/image itself would use, so the photo comes resized and in a modern format. */
export const photoUrl = (file: string, width: 1080 | 1920 = 1080) => `/_next/image?url=${encodeURIComponent(`/media/looks/${file}.jpg`)}&w=${width}&q=90`;

/** On a phone a connection is easily lost: wait this long before each new try. */
const RETRY_AFTER_MS = [400, 1500];

/** Photos are unpacked away from the main thread; three's own loader does it in the middle of a frame, which stops the scroll. */
export class PhotoLoader extends Loader<Texture> {
  protected readonly imageOrientation: ImageOrientation = "flipY";
  protected readonly colorSpaceOf: (url: string) => string = () => SRGBColorSpace;

  load(url: string, onLoad: (photo: Texture) => void, _onProgress?: unknown, onError?: (error: unknown) => void): void {
    // Unlike an <img>, a fetch does not say which formats the browser can read, and would be sent a heavy JPEG.
    const loader = new ImageBitmapLoader(this.manager).setRequestHeader({ Accept: "image/webp,*/*" }) as ImageBitmapLoader;
    loader.setOptions({ imageOrientation: this.imageOrientation, premultiplyAlpha: "none", colorSpaceConversion: "none" });
    const unpacked = (bitmap: ImageBitmap) => {
      const photo = new Texture(bitmap);
      photo.flipY = false;
      photo.colorSpace = this.colorSpaceOf(url);
      photo.minFilter = LinearMipmapLinearFilter;
      photo.anisotropy = 8;
      photo.needsUpdate = true;
      onLoad(photo);
    };
    const ask = ([wait, ...later]: readonly number[]) =>
      loader.load(url, unpacked, undefined, (error) => (wait === undefined ? onError?.(error) : void setTimeout(ask, wait, later)));
    ask(RETRY_AFTER_MS);
  }
}

/** Read unconverted, for a scene that writes it back unconverted: the picture is the file, pixel for pixel. */
export class RawPhotoLoader extends PhotoLoader {
  protected override readonly colorSpaceOf = () => NoColorSpace;
}

export const usePhotos = (urls: string[], loader: typeof PhotoLoader = PhotoLoader): Texture[] => useLoader(loader, urls);
