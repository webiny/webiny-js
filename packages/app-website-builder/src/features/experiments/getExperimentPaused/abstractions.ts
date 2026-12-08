import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ExperimentNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { ExperimentNotFoundError } from "~/domain/Experiment/errors.js";

export interface IGetExperimentPausedErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: ExperimentNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetExperimentPausedErrors[keyof IGetExperimentPausedErrors];

/**
 * Whether a running experiment is paused (the runtime kill-switch), by the experiment's entry id.
 */
export interface IGetExperimentPausedUseCase {
    execute(experimentEntryId: string): Promise<Result<boolean, UseCaseError>>;
}

export const GetExperimentPausedUseCase = createAbstraction<IGetExperimentPausedUseCase>(
    "WebsiteBuilder/GetExperimentPausedUseCase"
);

export namespace GetExperimentPausedUseCase {
    export type Interface = IGetExperimentPausedUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
