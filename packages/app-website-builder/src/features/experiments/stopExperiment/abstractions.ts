import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ExperimentNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { ExperimentNotFoundError } from "~/domain/Experiment/errors.js";
import type { ExperimentDto } from "../types.js";

export interface IStopExperimentErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: ExperimentNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IStopExperimentErrors[keyof IStopExperimentErrors];

/**
 * Stops (deactivates) a running experiment.
 */
export interface IStopExperimentUseCase {
    execute(id: string): Promise<Result<ExperimentDto, UseCaseError>>;
}

export const StopExperimentUseCase = createAbstraction<IStopExperimentUseCase>(
    "WebsiteBuilder/StopExperimentUseCase"
);

export namespace StopExperimentUseCase {
    export type Interface = IStopExperimentUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ExperimentDto, UseCaseError>>;
}
