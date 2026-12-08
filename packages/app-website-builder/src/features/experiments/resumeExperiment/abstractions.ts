import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ExperimentNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { ExperimentNotFoundError } from "~/domain/Experiment/errors.js";

export interface IResumeExperimentErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: ExperimentNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IResumeExperimentErrors[keyof IResumeExperimentErrors];

/**
 * Resumes a paused experiment, by the experiment's entry id.
 */
export interface IResumeExperimentUseCase {
    execute(experimentEntryId: string): Promise<Result<boolean, UseCaseError>>;
}

export const ResumeExperimentUseCase = createAbstraction<IResumeExperimentUseCase>(
    "WebsiteBuilder/ResumeExperimentUseCase"
);

export namespace ResumeExperimentUseCase {
    export type Interface = IResumeExperimentUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
