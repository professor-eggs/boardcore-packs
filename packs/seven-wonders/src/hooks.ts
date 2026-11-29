// The add-on kernel (D41, SP1 findings F1-F4): add-ons reach the base only through the extension
// points declared here, never by editing base code. Handlers are code in a static table; the state
// holds only the ids of the add-ons switched on, so state stays plain JSON.
import type { Json } from "@boardcore/pack-sdk";

export type Combine = "chain" | "collect" | "first";

/**
 * One handler. Its signature is fixed by its point (see POINTS in engine.ts), so the table can't state it: it is
 * written as a method's type, whose parameters TypeScript compares both ways, so a handler typed for its point
 * (`(s: State, seat: SeatId) => State`) fits, and a call passes it what the point passes. Its result is `unknown`
 * here. The caller of a point names the result type (`chain<number>(...)`), and `makeHooks` hands the result back
 * as that type unchecked: the point's comment in POINTS is the only statement of what its handlers return.
 */
type Handler = { handle(...args: readonly unknown[]): unknown }["handle"];

/** A handler table keyed by point name. */
export type Handlers = { readonly [point: string]: Handler };

export interface AddOn {
  readonly id: string;
  /** Other add-ons this one needs switched on. */
  readonly requires?: readonly string[];
  readonly handlers: Handlers;
}

export interface Hooks {
  /** chain: each handler gets the value so far and returns the next, in add-on order. */
  readonly chain: <T>(point: string, value: T, ...args: readonly unknown[]) => T;
  /** collect: every handler's result, flattened, in add-on order. */
  readonly collect: <T>(point: string, ...args: readonly unknown[]) => readonly T[];
  /** first: the first non-null result, or the fallback. */
  readonly first: <T>(point: string, fallback: T, ...args: readonly unknown[]) => T;
}

export function makeHooks(table: { readonly [id: string]: AddOn }, active: readonly string[], declared: { readonly [point: string]: Combine }): Hooks {
  const list = active.map((id) => {
    const a = table[id];
    if (!a) throw new Error(`unknown add-on ${id}`);
    return a;
  });
  const handlers = (point: string, want: Combine) => {
    if (declared[point] !== want) throw new Error(`extension point ${point} is not a ${want} point`);
    return list.flatMap((a) => (a.handlers[point] ? [a.handlers[point]] : []));
  };
  return {
    chain: <T>(point: string, value: T, ...args: readonly unknown[]) => handlers(point, "chain").reduce((v, h) => h(v, ...args) as T, value),
    collect: <T>(point: string, ...args: readonly unknown[]) => handlers(point, "collect").flatMap((h) => {
      const r = h(...args);
      return r === null || r === undefined ? [] : Array.isArray(r) ? (r as T[]) : [r as T];
    }),
    first: <T>(point: string, fallback: T, ...args: readonly unknown[]) => {
      for (const h of handlers(point, "first")) {
        const r = h(...args);
        if (r !== null && r !== undefined) return r as T;
      }
      return fallback;
    },
  };
}

/** Checks the add-on list: every id known, every requirement on. Returns a reason or null. */
export function checkAddOns(table: { readonly [id: string]: AddOn }, active: readonly string[]): string | null {
  for (const id of active) {
    const a = table[id];
    if (!a) return `unknown add-on ${id}`;
    for (const r of a.requires ?? []) if (!active.includes(r)) return `${id} needs ${r} switched on`;
  }
  return null;
}

export type JsonObj = { [k: string]: Json };
