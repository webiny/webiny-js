import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ExperimentNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { ExperimentNotFoundError } from "~/domain/Experiment/errors.js";

export interface IPauseExperimentErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: ExperimentNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IPauseExperimentErrors[keyof IPauseExperimentErrors];

/**
 * Pauses a running experiment (the runtime kill-switch), by the experiment's entry id: visitors get the control.
 */
export interface IPauseExperimentUseCase {
    execute(experimentEntryId: string): Promise<Result<boolean, UseCaseError>>;
}

export const PauseExperimentUseCase = createAbstraction<IPauseExperimentUseCase>(
    "WebsiteBuilder/PauseExperimentUseCase"
);

export namespace PauseExperimentUseCase {
    export type Interface = IPauseExperimentUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
