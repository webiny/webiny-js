import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    ExperimentNotAuthorizedError,
    ExperimentNotFoundError
} from "~/domain/Experiment/errors.js";

export interface IResumeExperimentErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: ExperimentNotAuthorizedError;
    gateway: GatewayError;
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
