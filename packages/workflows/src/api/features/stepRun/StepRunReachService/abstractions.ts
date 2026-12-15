import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Review } from "~/api/domain/review/Review.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewStep } from "~/api/domain/review/types.js";
import type { ReviewInvalidStateError } from "~/api/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/api/domain/review/errors.js";

export interface StepRunReachParams {
    review: Review;
    step: ReviewStep;
    actor: Actor;
    owner: Actor;
    now: string;
    failure: string | null;
    startFailure: string;
}

export type StepRunReachError = ReviewInvalidStateError | ReviewStepNotCurrentError;

export interface IStepRunReachService {
    reach(params: StepRunReachParams): Promise<Result<void, StepRunReachError>>;
}

export const StepRunReachService = createAbstraction<IStepRunReachService>("StepRunReachService");

export namespace StepRunReachService {
    export type Interface = IStepRunReachService;
    export type Params = StepRunReachParams;
    export type Error = StepRunReachError;
}
