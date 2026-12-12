/** Sizes for the draggable panels. Pure, so the arithmetic can be tested. */

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max));

/**
 * The new size of a panel after a drag. `start` is its size when the drag began,
 * and `delta` how far the pointer has moved along the axis. A panel that sits
 * after the handle shrinks as the pointer moves forward, so `direction` is -1.
 */
export function dragSize(start: number, delta: number, direction: 1 | -1, min: number, max: number) {
  return Math.round(clamp(start + direction * delta, min, max));
}

/** Arrow keys on a handle move it by this much; Shift makes it bigger. */
export const KEY_STEP = 24;
export const KEY_STEP_BIG = 96;

export function keyDelta(key: string, shift: boolean, horizontal: boolean): number | null {
  const step = shift ? KEY_STEP_BIG : KEY_STEP;
  const [less, more] = horizontal ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
  return key === less ? -step : key === more ? step : null;
}
