import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { StepRunTaskIdentity } from "~/api/domain/review/types.js";

export interface StepRunStaleCheckParams {
    reviewId: string;
    stepId: string;
    task: StepRunTaskIdentity;
}

export interface IStepRunStaleCheckService {
    isStale(params: StepRunStaleCheckParams): Promise<Result<boolean, ReviewPersistenceError>>;
}

export const StepRunStaleCheckService = createAbstraction<IStepRunStaleCheckService>(
    "StepRunStaleCheckService"
);

export namespace StepRunStaleCheckService {
    export type Interface = IStepRunStaleCheckService;
    export type Params = StepRunStaleCheckParams;
}
