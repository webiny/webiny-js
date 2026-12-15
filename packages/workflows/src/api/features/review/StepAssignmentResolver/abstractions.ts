import { createAbstraction } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewStep } from "~/api/domain/review/types.js";
import type { StepAssignmentResolution } from "~/api/domain/review/types.js";

export interface StepAssignmentResolverParams {
    review: ReviewData;
    step: ReviewStep;
    now: Date;
}

export interface IStepAssignmentResolver {
    resolve(params: StepAssignmentResolverParams): Promise<StepAssignmentResolution>;
}

export const StepAssignmentResolver =
    createAbstraction<IStepAssignmentResolver>("StepAssignmentResolver");

export namespace StepAssignmentResolver {
    export type Interface = IStepAssignmentResolver;
    export type Params = StepAssignmentResolverParams;
    export type Resolution = StepAssignmentResolution;
}
