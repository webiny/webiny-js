import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";

export interface AssignmentStrategyCard {
    value: RoutingStrategy;
    name: string;
    description: string;
}
