import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ZodType } from "zod";
import type { Review } from "~/api/domain/review/Review.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewStep } from "~/api/domain/review/types.js";
import type { ReviewInvalidStateError } from "~/api/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/api/domain/review/errors.js";
import type { WorkflowValidationError } from "~/api/domain/workflow/errors.js";
import type { WorkflowStep } from "~/api/domain/workflow/types.js";
import type { WorkflowValues } from "~/api/domain/workflow/types.js";

export interface StepTypeAvailability {
    available: boolean;
    unavailableReason: string | null;
}

export interface StepTypeValidateParams {
    step: WorkflowStep;
    workflow: WorkflowValues;
}

export interface StepTypeReachParams {
    review: Review;
    step: ReviewStep;
    actor: Actor;
    now: string;
}

export interface IStepType {
    readonly type: string;
    readonly title: string;
    readonly configSchema: ZodType | null;
    describeAvailability(): Promise<StepTypeAvailability>;
    validate(params: StepTypeValidateParams): Result<WorkflowStep, WorkflowValidationError>;
    checkConfig?(params: StepTypeValidateParams): Promise<Result<void, WorkflowValidationError>>;
    reach(
        params: StepTypeReachParams
    ): Promise<Result<void, ReviewInvalidStateError | ReviewStepNotCurrentError>>;
}

export const StepType = createAbstraction<IStepType>("StepType");

export namespace StepType {
    export type Interface = IStepType;
    export type Availability = StepTypeAvailability;
    export type ValidateParams = StepTypeValidateParams;
    export type CheckConfig = NonNullable<IStepType["checkConfig"]>;
    export type ReachParams = StepTypeReachParams;
}
