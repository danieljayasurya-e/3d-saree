/** Runs one saree from the first drop of cloth to the bag: folding, waiting to be caught, being thrown, going in. */
import gsap from "gsap";
import type { Mix } from "@/lib/mix";
import { bagOutline } from "./CarrierBag";
import { flightSeconds, isAimed, pathPoint, spring, throwSpeed, type Body, type Point, type Sample } from "./flight-path";
import { createPainter, type Box } from "./silk-paint";
import { createMesh, shapeSilk } from "./silk-shape";

export interface FlightParts {
  readonly stage: HTMLElement;
  readonly cloth: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly grip: HTMLElement;
  readonly hint: HTMLElement;
}
interface Voyage {
  readonly from: Point;
  readonly speed: Point;
  readonly began: number;
  readonly seconds: number;
  readonly unit: number;
}

const FOLDED_AT = 1.5;
/** How long the folded saree waits for a hand before it goes in by itself. */
const PATIENCE = 0.75;
/** The wait starts again when someone reaches for it or misses the bag. */
const SECOND_CHANCE = 1.1;
const QUICK_SECONDS = 0.4;
const REST = { pitch: -0.06, yaw: -0.4, roll: -0.05 };
const CLOSED = Math.PI / 2;
const STILL: Point = { x: 0, y: 0 };

const clamp = gsap.utils.clamp;

export function startFlight(parts: FlightParts, bagButton: HTMLElement, start: Point, silk: Mix["silk"], onDone: () => void): () => void {
  const { stage, cloth, canvas, grip, hint } = parts;
  const carriers = [...stage.querySelectorAll<SVGSVGElement>(".carrier")];
  const insides = stage.querySelector(".carrier-inside");
  const front = stage.querySelector(".carrier-front-panel");
  const painter = createPainter(canvas, silk);
  const mesh = createMesh();

  // GSAP drives these by changing them in place.
  const pose = { gather: 0.86, turn: 0, halve: 0, gap: 0.07, billow: 1, pitch: 0.12, yaw: 0, roll: 0.06, size: 0.6, drop: 1 };
  const carrier = { size: 0, sink: 0, open: 0, full: 0 };

  const measure = () => {
    const [width, height] = [window.innerWidth, window.innerHeight];
    const box = bagButton.getBoundingClientRect();
    const wide = clamp(104, 160, width * 0.28);
    // The header may still be sliding back into view, so aim for where the button will rest.
    const hook = { x: clamp(wide / 2 + 8, width - wide / 2 - 8, box.left + box.width / 2), y: Math.max(30, bagButton.offsetTop + box.height / 2) };
    const tall = (wide * 260) / 160;
    const unit = Math.min(230, width * 0.44, height * 0.3);
    return {
      width,
      height,
      wide,
      hook,
      unit,
      spread: Math.min(0.62, (width * 0.98) / (5 * unit)),
      mouth: { x: hook.x, y: hook.y + tall * 0.32 },
      over: { x: hook.x, y: hook.y - tall * 1.1 },
      inside: { x: hook.x, y: hook.y + tall * 0.62 },
      // On a phone it folds below and beside the bag, so both can be seen.
      home: {
        x: clamp(unit * 0.62, width - unit * 0.62, Math.min(start.x, hook.x - wide / 2 - unit * 0.35)),
        y: clamp(unit * 0.75, height - unit * 0.95, width < 768 ? Math.max(start.y, hook.y + tall * 0.95 + unit * 0.3) : start.y),
      },
    };
  };
  let room = measure();
  let time = 0;
  let body: Body = { ...room.home, vx: 0, vy: 0 };
  let sway: Body = { x: 0, y: 0, vx: 0, vy: 0 };
  let hand: { readonly id: number; readonly at: Point; readonly grab: Point } | null = null;
  let samples: readonly Sample[] = [];
  let goAt = FOLDED_AT + PATIENCE;
  let voyage: Voyage | null = null;
  let landing = false;
  let shrink = 0;
  let finished = false;

  const folding = gsap
    .timeline()
    .to(pose, { drop: 0, duration: 0.62, ease: "back.out(1.15)" }, 0)
    .to(pose, { billow: 0.35, roll: 0, duration: 0.7, ease: "sine.out" }, 0.1)
    .to(pose, { gather: CLOSED, duration: 0.62, ease: "power2.inOut" }, 0.36)
    .to(pose, { turn: CLOSED, billow: 0, duration: 0.6, ease: "power2.inOut" }, 0.6)
    .to(pose, { size: 1, pitch: 0.16, yaw: -0.16, duration: 0.62, ease: "power2.inOut" }, 0.6)
    .to(pose, { halve: 1, duration: 0.5, ease: "power2.inOut" }, 0.98)
    .to(pose, { pitch: REST.pitch, yaw: REST.yaw, roll: REST.roll, duration: 0.6, ease: "back.out(1.6)" }, 1.2)
    // The last of the air goes out as the top half lands on the back.
    .to(pose, { gap: 0.026, duration: 0.55, ease: "elastic.out(1, 0.55)" }, 1.32);
  const arriving = gsap
    .timeline({ delay: 0.85 })
    .to(carrier, { size: 1, duration: 0.6, ease: "back.out(1.5)" })
    .to(carrier, { open: 1, duration: 0.45, ease: "back.out(2)" }, 0.3);

  const finish = () => {
    if (finished) return;
    stop();
    // Runs on its own, so the bag still answers after this component has gone.
    bagButton.querySelector("svg")?.animate?.([{ transform: "none" }, { transform: "translateY(4px) scale(1.24, 0.9)" }, { transform: "translateY(-2px) scale(0.95, 1.1)" }, { transform: "none" }], { duration: 420, easing: "ease-out" });
    onDone();
  };

  const launch = (speed: Point, seconds = flightSeconds(body, room.inside, speed)) => {
    if (voyage) return;
    hand = null;
    folding.timeScale(seconds === QUICK_SECONDS ? 5 : 2);
    arriving.delay(0).timeScale(seconds === QUICK_SECONDS ? 5 : 2);
    voyage = { from: { x: body.x, y: body.y }, speed, began: time, seconds, unit: room.unit * pose.size * (1 - 0.42 * shrink) };
    gsap.to(pose, { pitch: 0.1, yaw: 0, roll: 0, duration: seconds, ease: "power2.in" });
  };

  const land = () => {
    landing = true;
    cloth.style.visibility = "hidden";
    grip.dataset.gone = "";
    arriving.progress(1);
    gsap
      .timeline({ onComplete: finish })
      .to(carrier, { sink: 1, duration: 0.09, ease: "power2.out" }, 0)
      .to(carrier, { full: 1, duration: 0.12, ease: "power2.out" }, 0)
      .to(carrier, { sink: 0, duration: 0.42, ease: "elastic.out(1.1, 0.4)" }, 0.09)
      .to(carrier, { open: 0, full: 0.55, duration: 0.2, ease: "power2.inOut" }, 0.14)
      .to(carrier, { size: 0.1, duration: 0.24, ease: "power3.in" }, 0.32);
  };

  const move = (seconds: number) => {
    if (voyage) {
      const t = Math.min(1, (time - voyage.began) / voyage.seconds);
      // A saree that sets off by itself gathers speed; a thrown one already has it.
      const at = voyage.speed === STILL ? t * t * (1.6 - 0.6 * t) : t;
      const next = pathPoint(voyage.from, voyage.speed, room.over, room.inside, voyage.seconds, at);
      body = { ...next, vx: (next.x - body.x) / seconds, vy: (next.y - body.y) / seconds };
      if (t === 1) land();
      return;
    }
    if (hand) {
      body = spring(body, { x: hand.at.x - hand.grab.x, y: hand.at.y - hand.grab.y }, 520, 34, seconds);
      return;
    }
    const calm = time < FOLDED_AT ? 0 : Math.sin(time * 2.4) * 3;
    body = spring(body, { x: room.home.x, y: room.home.y + calm }, 30, 7.5, seconds);
    if (time >= goAt) launch(STILL);
  };

  const place = (box: Box) => {
    const [width, height] = [Math.max(48, box.right - box.left), Math.max(48, box.bottom - box.top)];
    grip.style.width = `${width}px`;
    grip.style.height = `${height}px`;
    grip.style.transform = `translate(${box.left}px, ${box.top}px)`;
    hint.toggleAttribute("data-shown", !hand && !voyage && time > FOLDED_AT - 0.35 && Math.hypot(body.x - room.home.x, body.y - room.home.y) < 30);
    hint.style.transform = `translate(${body.x}px, ${body.y + room.unit * 0.72}px) translateX(-50%)`;
  };

  /** 0 to 1 as a hand brings the saree up to the bag. */
  const nearness = () => (hand ? clamp(0, 1, 1 - (Math.hypot(body.x - room.mouth.x, body.y - room.mouth.y) - 80) / 260) : 0);

  const drawCarrier = () => {
    const { hook, wide } = room;
    const near = nearness();
    const { inside, front: panel } = bagOutline(carrier.open + near * 0.5, carrier.full);
    insides?.setAttribute("d", inside);
    front?.setAttribute("d", panel);
    const lean = hand ? clamp(-7, 7, (hook.x - body.x) * 0.012) * near : Math.sin(time * 3.1) * 1.6;
    const top = hook.y - (wide * 260 * 0.06) / 160;
    carriers.forEach((part) => {
      part.style.visibility = carrier.size > 0.02 ? "visible" : "hidden";
      part.style.transform = `translate(${hook.x - wide / 2}px, ${top + carrier.sink * 12}px) rotate(${lean}deg) scale(${carrier.size}, ${carrier.size * (1 + carrier.sink * 0.05)})`;
    });
  };

  const draw = (seconds: number) => {
    const falling = pose.drop * (body.y + room.unit * 1.4);
    const speed = { x: body.vx, y: body.vy };
    // Loosely sprung, so the cloth goes on swinging after the hand has stopped.
    sway = spring(sway, { x: clamp(-0.55, 0.55, speed.x / 2600), y: clamp(-0.5, 0.5, -speed.y / 2600) }, 260, 13, seconds);
    const travelled = voyage ? Math.min(1, (time - voyage.began) / voyage.seconds) : 0;
    const docked = (room.wide * 0.64) / room.unit;
    const size = voyage ? gsap.utils.interpolate(voyage.unit / room.unit, docked, Math.min(1, travelled * 1.25) ** 1.4) : pose.size * gsap.utils.interpolate(room.spread / 0.6, 1, clamp(0, 1, (pose.size - 0.6) / 0.4));
    // It gets smaller next to the bag, so the open mouth stays in view.
    shrink += (nearness() - shrink) * Math.min(1, seconds * 9);
    const unit = room.unit * size * (voyage ? 1 : 1 - 0.42 * shrink);
    // In front of the bag until its hem has cleared the mouth, then down between the two sides.
    cloth.toggleAttribute("data-over", !voyage || (travelled < 0.7 && body.y + unit * 0.6 > room.mouth.y));
    const grab = hand ? { x: hand.grab.x / unit, y: -hand.grab.y / unit } : STILL;
    const breath = Math.sin(time * 2.4 + 1) * 0.05;
    shapeSilk(
      mesh,
      { ...pose, yaw: pose.yaw + breath + sway.x * 0.5, pitch: pose.pitch + breath * 0.8 - sway.y * 0.5, roll: pose.roll - sway.x * 0.45 },
      { gripX: grab.x, gripY: grab.y, x: sway.x, y: sway.y, droop: hand ? 0.35 : 0 },
      time,
    );
    if (painter) place(painter.paint(mesh, { x: body.x, y: body.y - falling, unit, shut: pose.halve === 1 && pose.gather === CLOSED }));
  };

  const tick = (_: number, elapsed: number) => {
    const seconds = clamp(0.001, 0.1, elapsed / 1000);
    time += seconds;
    try {
      if (!landing) move(seconds);
      if (!landing) draw(seconds);
      drawCarrier();
    } catch (error) {
      // A drawing fault must not cost the visitor their saree.
      finish();
      throw error;
    }
  };

  const onHold = (event: PointerEvent) => {
    if (landing || hand || event.button !== 0) return;
    grip.setPointerCapture?.(event.pointerId);
    grip.dataset.held = "";
    voyage = null;
    gsap.killTweensOf(pose, "pitch,yaw,roll");
    gsap.to(pose, { pitch: REST.pitch, yaw: -0.24, roll: 0, duration: 0.3 });
    const at = { x: event.clientX, y: event.clientY };
    hand = { id: event.pointerId, at, grab: { x: at.x - body.x, y: at.y - body.y } };
    samples = [{ ...at, time: event.timeStamp }];
  };
  const onMove = (event: PointerEvent) => {
    if (!hand) {
      goAt = Math.max(goAt, time + SECOND_CHANCE);
      return;
    }
    if (event.pointerId !== hand.id) return;
    hand = { ...hand, at: { x: event.clientX, y: event.clientY } };
    samples = [...samples.slice(-12), { x: event.clientX, y: event.clientY, time: event.timeStamp }];
  };
  const onRelease = (event: PointerEvent) => {
    if (!hand || event.pointerId !== hand.id) return;
    const speed = event.type === "pointercancel" ? STILL : throwSpeed(samples, event.timeStamp);
    const at = hand.at;
    delete grip.dataset.held;
    hand = null;
    if (isAimed(at, speed, room.mouth) || isAimed(at, STILL, room.inside)) return launch(speed);
    body = { ...body, vx: clamp(-2400, 2400, speed.x), vy: clamp(-2400, 2400, speed.y) };
    goAt = time + SECOND_CHANCE;
  };

  const sendNow = () => (voyage || landing ? finish() : launch(STILL, QUICK_SECONDS));
  // Pressing "Add to bag" again must not end this flight, or the same press would start the next one.
  const onAdd = (event: Event) => event.target instanceof Element && event.target.closest('[aria-disabled="true"]') !== null;
  const onElsewhere = (event: PointerEvent) => event.target !== grip && !hand && !onAdd(event) && sendNow();
  const onKey = (event: KeyboardEvent) => (event.key === "Escape" || (event.key === "Enter" && !onAdd(event))) && !event.repeat && sendNow();
  // Frames stop in a hidden tab, and it may never come back.
  const onHide = () => document.visibilityState === "hidden" && finish();
  const onResize = () => {
    room = measure();
    stage.style.setProperty("--carrier", `${room.wide}px`);
  };

  const listeners = new AbortController();
  const { signal } = listeners;
  grip.addEventListener("pointerdown", onHold, { signal });
  grip.addEventListener("pointermove", onMove, { signal });
  grip.addEventListener("pointerup", onRelease, { signal });
  grip.addEventListener("pointercancel", onRelease, { signal });
  window.addEventListener("pointerdown", onElsewhere, { signal, capture: true });
  window.addEventListener("keydown", onKey, { signal });
  window.addEventListener("resize", onResize, { signal });
  document.addEventListener("visibilitychange", onHide, { signal });

  function stop() {
    finished = true;
    listeners.abort();
    gsap.ticker.remove(tick);
    folding.kill();
    arriving.kill();
    gsap.killTweensOf([pose, carrier]);
  }

  onResize();
  gsap.ticker.add(tick);
  return stop;
}
