import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ExperimentNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { ExperimentNotFoundError } from "~/domain/Experiment/errors.js";

export interface IDeleteExperimentErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: ExperimentNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IDeleteExperimentErrors[keyof IDeleteExperimentErrors];

/**
 * Deletes an experiment (not its variants).
 */
export interface IDeleteExperimentUseCase {
    execute(id: string): Promise<Result<boolean, UseCaseError>>;
}

export const DeleteExperimentUseCase = createAbstraction<IDeleteExperimentUseCase>(
    "WebsiteBuilder/DeleteExperimentUseCase"
);

export namespace DeleteExperimentUseCase {
    export type Interface = IDeleteExperimentUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
