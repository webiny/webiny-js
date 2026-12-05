import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    ExperimentAlreadyActiveError,
    ExperimentNotAuthorizedError,
    ExperimentNotFoundError,
    ExperimentValidationError
} from "~/domain/Experiment/errors.js";
import type { ExperimentDto } from "../types.js";

export interface IStartExperimentErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: ExperimentNotAuthorizedError;
    validation: ExperimentValidationError;
    alreadyActive: ExperimentAlreadyActiveError;
    gateway: GatewayError;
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
