import { createAbstraction, type Result } from "@webiny/feature/api";
import type { RoutingDependencyError } from "~/api/domain/routing/errors.js";
import type {
    RoutingEvaluateParams,
    RoutingEvaluation,
    RoutingMember,
    RoutingMembersParams,
    RoutingUserCheck,
    RoutingUserCheckParams
} from "~/api/domain/routing/types.js";

export interface IRoutingEvaluatorService {
    evaluate(
        params: RoutingEvaluateParams
    ): Promise<Result<RoutingEvaluation, RoutingDependencyError>>;
    listMembers(
        params: RoutingMembersParams
    ): Promise<Result<RoutingMember[], RoutingDependencyError>>;
    checkUser(
        params: RoutingUserCheckParams
    ): Promise<Result<RoutingUserCheck, RoutingDependencyError>>;
}

export const RoutingEvaluatorService =
    createAbstraction<IRoutingEvaluatorService>("RoutingEvaluatorService");

export namespace RoutingEvaluatorService {
    export type Interface = IRoutingEvaluatorService;
    export type EvaluateParams = RoutingEvaluateParams;
    export type Evaluation = RoutingEvaluation;
    export type MembersParams = RoutingMembersParams;
    export type Member = RoutingMember;
    export type UserCheckParams = RoutingUserCheckParams;
    export type UserCheck = RoutingUserCheck;
    export type Error = RoutingDependencyError;
    export type EvaluateReturn = Promise<Result<RoutingEvaluation, RoutingDependencyError>>;
    export type MembersReturn = Promise<Result<RoutingMember[], RoutingDependencyError>>;
    export type UserCheckReturn = Promise<Result<RoutingUserCheck, RoutingDependencyError>>;
}
