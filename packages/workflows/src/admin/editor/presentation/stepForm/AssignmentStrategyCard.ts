import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";

// One radio card of the Strategy control (R297).
export interface AssignmentStrategyCard {
    // The stored strategy.
    value: RoutingStrategy;
    name: string;
    description: string;
}
