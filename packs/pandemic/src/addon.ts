// What a Pandemic add-on may bring besides hook handlers: actions, events, phases and interrupts.
import type { Handlers } from "./hooks";
import type { PointSig } from "./engine";
import type { ActionDef, Ctx, EventDef, InterruptDef, PhaseDef } from "./engine";

export interface PandemicAddOn {
  readonly id: string;
  readonly requires?: readonly string[];
  /** Hook handlers; a function when they need the game's context (to place cubes, say). */
  readonly handlers: Handlers<PointSig> | ((ctx: Ctx) => Handlers<PointSig>);
  readonly actions?: readonly ActionDef[];
  readonly events?: readonly EventDef[];
  readonly phases?: { readonly [id: string]: PhaseDef };
  readonly interrupts?: { readonly [kind: string]: InterruptDef };
}
