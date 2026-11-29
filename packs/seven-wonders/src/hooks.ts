// The add-on kernel (D41, SP1 findings F1-F4): add-ons reach the base only through the extension
// points declared here, never by editing base code. Handlers are code in a static table; the state
// holds only the ids of the add-ons switched on, so state stays plain JSON.
import type { Json } from "@boardcore/pack-sdk";

export type Combine = "chain" | "collect" | "first";

type Fn = (...args: readonly never[]) => unknown;
type Args<F> = F extends (...args: infer A extends readonly unknown[]) => unknown ? A : never;
type Value<F> = F extends (value: infer V, ...rest: readonly never[]) => unknown ? V : never;
type Rest<F> = F extends (value: never, ...rest: infer R extends readonly unknown[]) => unknown ? R : never;
type Out<F> = F extends (...args: readonly never[]) => infer R ? R : never;
type Elem<R> = R extends readonly (infer E)[] ? E : Exclude<R, null | undefined>;
type PointsOf<D, C extends Combine> = { [K in keyof D]: D[K] extends C ? K : never }[keyof D];

/** A handler table: for each point it handles, a function of exactly that point's signature (M[point]). */
export type Handlers<M> = { readonly [K in keyof M]?: M[K] };

export interface AddOn<M> {
  readonly id: string;
  /** Other add-ons this one needs switched on. */
  readonly requires?: readonly string[];
  readonly handlers: Handlers<M>;
}

/** M: each point's handler signature; D: each point's combine (POINTS). A call is checked against both. */
export interface Hooks<M extends { readonly [K in keyof M]: Fn }, D extends { readonly [K in keyof M]: Combine }> {
  /** chain: each handler gets the value so far and returns the next, in add-on order. */
  readonly chain: <K extends PointsOf<D, "chain"> & keyof M>(point: K, value: Value<M[K]>, ...rest: Rest<M[K]>) => Out<M[K]>;
  /** collect: every handler's result, flattened, in add-on order. */
  readonly collect: <K extends PointsOf<D, "collect"> & keyof M>(point: K, ...args: Args<M[K]>) => readonly Elem<Out<M[K]>>[];
  /** first: the first non-null result, or the fallback. */
  readonly first: <K extends PointsOf<D, "first"> & keyof M, F>(point: K, fallback: F, ...args: Args<M[K]>) => Exclude<Out<M[K]>, null | undefined> | F;
}

/**
 * A handler as the kernel calls it. It is a method's type, whose parameters TypeScript compares both ways, so a
 * handler of M's signature is held as one without a cast. This and the one result cast in each combine below are
 * the kernel's unchecked steps: a table's handlers have M's signatures (checked where each table is written), and
 * each combine passes them M's arguments, so they give M's results.
 */
type Loose = { call(...args: readonly unknown[]): unknown }["call"];

export function makeHooks<M extends { readonly [K in keyof M]: Fn }, D extends { readonly [K in keyof M]: Combine }>(
  table: { readonly [id: string]: AddOn<M> },
  active: readonly string[],
  declared: D,
): Hooks<M, D> {
  const list = active.map((id) => {
    const a = table[id];
    if (!a) throw new Error(`unknown add-on ${id}`);
    return a;
  });
  const handlers = (point: keyof M, want: Combine): Loose[] => {
    if (declared[point] !== want) throw new Error(`extension point ${String(point)} is not a ${want} point`);
    return list.flatMap((a): Loose[] => {
      const h = a.handlers[point];
      return h ? [h] : [];
    });
  };
  return {
    chain: <K extends PointsOf<D, "chain"> & keyof M>(point: K, value: Value<M[K]>, ...rest: Rest<M[K]>) =>
      handlers(point, "chain").reduce<unknown>((v, h) => h(v, ...rest), value) as Out<M[K]>,
    collect: <K extends PointsOf<D, "collect"> & keyof M>(point: K, ...args: Args<M[K]>) =>
      handlers(point, "collect").flatMap((h): readonly unknown[] => {
        const r = h(...args);
        return r === null || r === undefined ? [] : Array.isArray(r) ? r : [r];
      }) as readonly Elem<Out<M[K]>>[],
    first: <K extends PointsOf<D, "first"> & keyof M, F>(point: K, fallback: F, ...args: Args<M[K]>) => {
      for (const h of handlers(point, "first")) {
        const r = h(...args);
        if (r !== null && r !== undefined) return r as Exclude<Out<M[K]>, null | undefined>;
      }
      return fallback;
    },
  };
}

/** Checks the add-on list: every id known, every requirement on. Returns a reason or null. */
export function checkAddOns<M>(table: { readonly [id: string]: AddOn<M> }, active: readonly string[]): string | null {
  for (const id of active) {
    const a = table[id];
    if (!a) return `unknown add-on ${id}`;
    for (const r of a.requires ?? []) if (!active.includes(r)) return `${id} needs ${r} switched on`;
  }
  return null;
}

export type JsonObj = { [k: string]: Json };
