import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { RoutingDependencyError } from "~/api/domain/routing/errors.js";
import type { RoutingStrategyName } from "~/api/domain/routing/types.js";
import type { RoutingUser } from "~/api/domain/routing/types.js";

export interface RoutingStrategyOrderParams {
    strategy: RoutingStrategyName;
    candidates: RoutingUser[];
    model: string;
    workflowId: string | null;
    reviewId: string | null;
    stepId: string;
}

export interface IRoutingStrategyService {
    order(
        params: RoutingStrategyOrderParams
    ): Promise<Result<RoutingUser[], RoutingDependencyError>>;
}

export const RoutingStrategyService =
    createAbstraction<IRoutingStrategyService>("RoutingStrategyService");

export namespace RoutingStrategyService {
    export type Interface = IRoutingStrategyService;
    export type OrderParams = RoutingStrategyOrderParams;
    export type Return = Promise<Result<RoutingUser[], RoutingDependencyError>>;
}
