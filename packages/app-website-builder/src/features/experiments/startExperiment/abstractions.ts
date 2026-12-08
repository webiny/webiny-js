import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ExperimentAlreadyActiveError } from "~/domain/Experiment/errors.js";
import type { ExperimentNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { ExperimentNotFoundError } from "~/domain/Experiment/errors.js";
import type { ExperimentValidationError } from "~/domain/Experiment/errors.js";
import type { ExperimentDto } from "../types.js";

export interface IStartExperimentErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: ExperimentNotAuthorizedError;
    validation: ExperimentValidationError;
    alreadyActive: ExperimentAlreadyActiveError;
    domain: DomainError;
}

type UseCaseError = IStartExperimentErrors[keyof IStartExperimentErrors];

/**
 * Starts (activates) an experiment.
 */
export interface IStartExperimentUseCase {
    execute(id: string): Promise<Result<ExperimentDto, UseCaseError>>;
}

export const StartExperimentUseCase = createAbstraction<IStartExperimentUseCase>(
    "WebsiteBuilder/StartExperimentUseCase"
);

export namespace StartExperimentUseCase {
    export type Interface = IStartExperimentUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ExperimentDto, UseCaseError>>;
}
