// What a Pandemic add-on may bring besides hook handlers: actions, events, phases and interrupts.
import type { HandlersOf } from "./hooks";
import type { POINTS, PointSig } from "./engine";
import type { ActionDef, Ctx, EventDef, InterruptDef, PhaseDef } from "./engine";

type Handlers = HandlersOf<PointSig, typeof POINTS>;

export interface PandemicAddOn {
  readonly id: string;
  readonly requires?: readonly string[];
  /** Hook handlers; a function when they need the game's context (to place cubes, say). */
  readonly handlers: Handlers | ((ctx: Ctx) => Handlers);
  readonly actions?: readonly ActionDef[];
  readonly events?: readonly EventDef[];
  readonly phases?: { readonly [id: string]: PhaseDef };
  readonly interrupts?: { readonly [kind: string]: InterruptDef };
}
