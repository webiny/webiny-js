import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ExperimentNotAuthorizedError } from "~/domain/experiment/errors.js";
import type { ExperimentPersistenceError } from "~/domain/experiment/errors.js";

type UseCaseError = ExperimentNotAuthorizedError | ExperimentPersistenceError;

export interface IPauseExperimentUseCase {
    execute(experimentEntryId: string): Promise<Result<boolean, UseCaseError>>;
}

export const PauseExperimentUseCase = createAbstraction<IPauseExperimentUseCase>(
    "Wb/PauseExperimentUseCase"
);

export namespace PauseExperimentUseCase {
    export type Interface = IPauseExperimentUseCase;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
