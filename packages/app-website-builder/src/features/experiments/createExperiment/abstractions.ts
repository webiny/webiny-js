import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ExperimentNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { ExperimentValidationError } from "~/domain/Experiment/errors.js";
import type { CreateExperimentInput } from "../types.js";
import type { ExperimentDto } from "../types.js";

export interface ICreateExperimentErrors {
    notAuthorized: ExperimentNotAuthorizedError;
    validation: ExperimentValidationError;
    domain: DomainError;
}

type UseCaseError = ICreateExperimentErrors[keyof ICreateExperimentErrors];

/**
 * Creates an experiment on a page revision.
 */
export interface ICreateExperimentUseCase {
    execute(input: CreateExperimentInput): Promise<Result<ExperimentDto, UseCaseError>>;
}

export const CreateExperimentUseCase = createAbstraction<ICreateExperimentUseCase>(
    "WebsiteBuilder/CreateExperimentUseCase"
);

export namespace CreateExperimentUseCase {
    export type Interface = ICreateExperimentUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ExperimentDto, UseCaseError>>;
}
