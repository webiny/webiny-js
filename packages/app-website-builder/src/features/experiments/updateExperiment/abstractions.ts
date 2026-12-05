import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    ExperimentNotAuthorizedError,
    ExperimentNotFoundError,
    ExperimentValidationError
} from "~/domain/Experiment/errors.js";
import type { ExperimentDto, UpdateExperimentInput } from "../types.js";

export interface IUpdateExperimentErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: ExperimentNotAuthorizedError;
    validation: ExperimentValidationError;
    gateway: GatewayError;
}

type UseCaseError = IUpdateExperimentErrors[keyof IUpdateExperimentErrors];

/**
 * Updates an experiment's name, traffic split, targeting or analytics.
 */
export interface IUpdateExperimentUseCase {
    execute(id: string, input: UpdateExperimentInput): Promise<Result<ExperimentDto, UseCaseError>>;
}

export const UpdateExperimentUseCase = createAbstraction<IUpdateExperimentUseCase>(
    "WebsiteBuilder/UpdateExperimentUseCase"
);

export namespace UpdateExperimentUseCase {
    export type Interface = IUpdateExperimentUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ExperimentDto, UseCaseError>>;
}
