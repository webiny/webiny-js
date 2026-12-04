import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    ExperimentNotAuthorizedError,
    ExperimentNotFoundError
} from "~/domain/Experiment/errors.js";
import type { ExperimentDto } from "../types.js";

export interface IStopExperimentErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: ExperimentNotAuthorizedError;
    gateway: GatewayError;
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
