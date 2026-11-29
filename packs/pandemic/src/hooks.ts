// The add-on kernel (D41, SP1 findings F1-F4): add-ons reach the base only through the extension
// points declared here, never by editing base code. Handlers are code in a static table; the state
// holds only the ids of the add-ons switched on, so state stays plain JSON.
import type { Json } from "@boardcore/pack-sdk";

export type Combine = "chain" | "collect" | "first";

/** A chain point: the value each handler gets and returns, and the arguments after it. */
export type ChainPoint = { readonly value: unknown; readonly rest: readonly unknown[] };
/** A collect point: its arguments, and the item each handler gives a list of. */
export type CollectPoint = { readonly args: readonly unknown[]; readonly item: unknown };
/** A first point: its arguments, and its result (null or undefined: no result). */
export type FirstPoint = { readonly args: readonly unknown[]; readonly out: unknown };

type Chains<C> = { readonly [K in keyof C]: ChainPoint };
type Collects<L> = { readonly [K in keyof L]: CollectPoint };
type Firsts<F> = { readonly [K in keyof F]: FirstPoint };

/** For each point it handles, a function of exactly that point's signature. */
export type ChainHandlers<C extends Chains<C>> = { readonly [K in keyof C]?: (value: C[K]["value"], ...rest: C[K]["rest"]) => C[K]["value"] };
export type CollectHandlers<L extends Collects<L>> = { readonly [K in keyof L]?: (...args: L[K]["args"]) => readonly L[K]["item"][] };
export type FirstHandlers<F extends Firsts<F>> = { readonly [K in keyof F]?: (...args: F[K]["args"]) => F[K]["out"] };
export type Handlers<C extends Chains<C>, L extends Collects<L>, F extends Firsts<F>> = ChainHandlers<C> & CollectHandlers<L> & FirstHandlers<F>;

/** How each point combines: the declared table (POINTS), checked against the points' signatures. */
export type Declared<C, L, F> = { readonly [K in keyof C]: "chain" } & { readonly [K in keyof L]: "collect" } & { readonly [K in keyof F]: "first" };

export interface AddOn<C extends Chains<C>, L extends Collects<L>, F extends Firsts<F>> {
  readonly id: string;
  /** Other add-ons this one needs switched on. */
  readonly requires?: readonly string[];
  readonly handlers: Handlers<C, L, F>;
}

export interface Hooks<C extends Chains<C>, L extends Collects<L>, F extends Firsts<F>> {
  /** chain: each handler gets the value so far and returns the next, in add-on order. */
  readonly chain: <K extends keyof C & string>(point: K, value: C[K]["value"], ...rest: C[K]["rest"]) => C[K]["value"];
  /** collect: every handler's list, joined, in add-on order. */
  readonly collect: <K extends keyof L & string>(point: K, ...args: L[K]["args"]) => readonly L[K]["item"][];
  /** first: the first result that isn't null or undefined, or the fallback. */
  readonly first: <K extends keyof F & string, B>(point: K, fallback: B, ...args: F[K]["args"]) => NonNullable<F[K]["out"]> | B;
}

type Fn = (...args: readonly never[]) => unknown;
type Keys<M, D, W extends Combine> = { [K in keyof D & keyof M]: D[K] extends W ? K : never }[keyof D & keyof M];
type Elem<R> = R extends readonly (infer E)[] ? E : never;

/** The points of a table of handler signatures M (each point's function type) declared as D (POINTS). */
export type ChainsOf<M, D> = {
  readonly [K in Keys<M, D, "chain">]: M[K] extends (value: infer V, ...rest: infer R extends readonly unknown[]) => unknown ? { readonly value: V; readonly rest: R } : never;
};
export type CollectsOf<M, D> = {
  readonly [K in Keys<M, D, "collect">]: M[K] extends (...args: infer A extends readonly unknown[]) => infer R ? { readonly args: A; readonly item: Elem<R> } : never;
};
export type FirstsOf<M, D> = {
  readonly [K in Keys<M, D, "first">]: M[K] extends (...args: infer A extends readonly unknown[]) => infer R ? { readonly args: A; readonly out: R } : never;
};
export type HooksOf<M extends { readonly [K in keyof M]: Fn }, D> = Hooks<ChainsOf<M, D>, CollectsOf<M, D>, FirstsOf<M, D>>;
export type AddOnOf<M extends { readonly [K in keyof M]: Fn }, D> = AddOn<ChainsOf<M, D>, CollectsOf<M, D>, FirstsOf<M, D>>;
export type HandlersOf<M extends { readonly [K in keyof M]: Fn }, D> = Handlers<ChainsOf<M, D>, CollectsOf<M, D>, FirstsOf<M, D>>;

export function makeHooks<C extends Chains<C>, L extends Collects<L>, F extends Firsts<F>>(
  table: { readonly [id: string]: AddOn<C, L, F> },
  active: readonly string[],
  declared: Declared<C, L, F>,
): Hooks<C, L, F> {
  const list = active.map((id) => {
    const a = table[id];
    if (!a) throw new Error(`unknown add-on ${id}`);
    return a.handlers;
  });
  const chains: readonly ChainHandlers<C>[] = list;
  const collects: readonly CollectHandlers<L>[] = list;
  const firsts: readonly FirstHandlers<F>[] = list;
  const combine: { readonly [point: string]: Combine | undefined } = declared;
  const check = (point: string, want: Combine) => {
    if (combine[point] !== want) throw new Error(`extension point ${point} is not a ${want} point`);
  };
  return {
    chain: <K extends keyof C & string>(point: K, value: C[K]["value"], ...rest: C[K]["rest"]) => {
      check(point, "chain");
      let v = value;
      for (const t of chains) {
        const h = t[point];
        if (h) v = h(v, ...rest);
      }
      return v;
    },
    collect: <K extends keyof L & string>(point: K, ...args: L[K]["args"]) => {
      check(point, "collect");
      return collects.flatMap((t) => {
        const h = t[point];
        return h ? h(...args) : [];
      });
    },
    first: <K extends keyof F & string, B>(point: K, fallback: B, ...args: F[K]["args"]) => {
      check(point, "first");
      for (const t of firsts) {
        const h = t[point];
        const r = h ? h(...args) : null;
        if (r !== null && r !== undefined) return r;
      }
      return fallback;
    },
  };
}

/** Checks the add-on list: every id known, every requirement on. Returns a reason or null. */
export function checkAddOns(table: { readonly [id: string]: { readonly requires?: readonly string[] } }, active: readonly string[]): string | null {
  for (const id of active) {
    const a = table[id];
    if (!a) return `unknown add-on ${id}`;
    for (const r of a.requires ?? []) if (!active.includes(r)) return `${id} needs ${r} switched on`;
  }
  return null;
}

export type JsonObj = { [k: string]: Json };
