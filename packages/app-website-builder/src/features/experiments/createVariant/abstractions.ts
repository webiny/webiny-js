import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ExperimentNotFoundError } from "~/domain/Experiment/errors.js";
import type { VariantNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { VariantValidationError } from "~/domain/Experiment/errors.js";
import type { CreateVariantInput } from "../types.js";
import type { VariantDto } from "../types.js";

export interface ICreateVariantErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: VariantNotAuthorizedError;
    validation: VariantValidationError;
    domain: DomainError;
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
