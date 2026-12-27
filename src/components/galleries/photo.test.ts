import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { PhotoLoader } from "./photo";

const picture = { width: 4, height: 4, close: () => {} };
const answer = () => Promise.resolve({ blob: () => Promise.resolve(new Blob()) });
const dropped = () => Promise.reject(new TypeError("Failed to fetch"));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("createImageBitmap", () => Promise.resolve(picture));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("asks again when the connection drops, so one lost photo does not cost the gallery", async () => {
  const fetching = vi.fn().mockImplementationOnce(dropped).mockImplementationOnce(dropped).mockImplementation(answer);
  vi.stubGlobal("fetch", fetching);
  const [onLoad, onError] = [vi.fn(), vi.fn()];

  new PhotoLoader().load("/dropped-twice.jpg", onLoad, undefined, onError);
  await vi.runAllTimersAsync();

  expect(fetching).toHaveBeenCalledTimes(3);
  expect(onLoad).toHaveBeenCalledOnce();
  expect(onLoad.mock.calls[0][0].image).toBe(picture);
  expect(onError).not.toHaveBeenCalled();
});

test("gives up after three tries, so the plain version can take over", async () => {
  const fetching = vi.fn().mockImplementation(dropped);
  vi.stubGlobal("fetch", fetching);
  const [onLoad, onError] = [vi.fn(), vi.fn()];

  new PhotoLoader().load("/always-dropped.jpg", onLoad, undefined, onError);
  await vi.runAllTimersAsync();

  expect(fetching).toHaveBeenCalledTimes(3);
  expect(onError).toHaveBeenCalledOnce();
  expect(onLoad).not.toHaveBeenCalled();
});
