import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";

// Every strategy the server stores (`reviewStepConfigSchema`), in the order the editor offers them as radio cards.
export const ASSIGNMENT_STRATEGIES: RoutingStrategy[] = ["none", "roundRobin", "leastLoaded"];
