import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    ExperimentNotFoundError,
    VariantNotAuthorizedError,
    VariantValidationError
} from "~/domain/Experiment/errors.js";
import type { CreateVariantInput, VariantDto } from "../types.js";

export interface ICreateVariantErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: VariantNotAuthorizedError;
    validation: VariantValidationError;
    gateway: GatewayError;
}

type UseCaseError = ICreateVariantErrors[keyof ICreateVariantErrors];

/**
 * Creates a variant of an experiment; the API copies its content from the experiment's baseline.
 */
export interface ICreateVariantUseCase {
    execute(input: CreateVariantInput): Promise<Result<VariantDto, UseCaseError>>;
}

export const CreateVariantUseCase = createAbstraction<ICreateVariantUseCase>(
    "WebsiteBuilder/CreateVariantUseCase"
);

export namespace CreateVariantUseCase {
    export type Interface = ICreateVariantUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<VariantDto, UseCaseError>>;
}
