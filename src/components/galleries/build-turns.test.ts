import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { LONGEST_MS, pageRests, REST_MS, takeTurn } from "./build-turns";

const leaving: (() => void)[] = [];
const take = () => {
  const build = vi.fn();
  const done = takeTurn(build);
  leaving.push(done);
  return { build, done };
};

// One clock for the whole file: the turns remember when the page last moved.
beforeAll(() => void vi.useFakeTimers());
afterAll(() => void vi.useRealTimers());
afterEach(() => {
  leaving.splice(0).forEach((done) => done());
  vi.advanceTimersByTime(LONGEST_MS);
});

test("scenes are built one after another", () => {
  const [first, second] = [take(), take()];
  vi.advanceTimersByTime(10);
  expect(first.build).toHaveBeenCalledOnce();
  expect(second.build).not.toHaveBeenCalled();
  first.done();
  vi.advanceTimersByTime(10);
  expect(second.build).toHaveBeenCalledOnce();
});

test("nothing is built while the page is moving", () => {
  window.dispatchEvent(new Event("scroll"));
  const { build } = take();
  vi.advanceTimersByTime(REST_MS - 10);
  window.dispatchEvent(new Event("scroll"));
  vi.advanceTimersByTime(REST_MS - 10);
  expect(build).not.toHaveBeenCalled();
  vi.advanceTimersByTime(20);
  expect(build).toHaveBeenCalledOnce();
});

test("a scene that never reports back does not hold up the next", () => {
  take();
  const second = take();
  vi.advanceTimersByTime(LONGEST_MS + 20);
  expect(second.build).toHaveBeenCalledOnce();
});

test("a scene that was given up is skipped", () => {
  const [first, second, third] = [take(), take(), take()];
  second.done();
  vi.advanceTimersByTime(10);
  first.done();
  vi.advanceTimersByTime(10);
  expect(second.build).not.toHaveBeenCalled();
  expect(third.build).toHaveBeenCalledOnce();
});

test("heavy work waits for the page to rest, unless its scene is about to be seen", async () => {
  const [patient, urgent] = [vi.fn(), vi.fn()];
  let close = false;
  window.dispatchEvent(new Event("scroll"));
  void pageRests(() => false).then(patient);
  void pageRests(() => close).then(urgent);
  await vi.advanceTimersByTimeAsync(REST_MS / 2);
  expect(urgent).not.toHaveBeenCalled();
  close = true;
  await vi.advanceTimersByTimeAsync(REST_MS / 4);
  expect(urgent).toHaveBeenCalledOnce();
  expect(patient).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(REST_MS / 2);
  expect(patient).toHaveBeenCalledOnce();
});
