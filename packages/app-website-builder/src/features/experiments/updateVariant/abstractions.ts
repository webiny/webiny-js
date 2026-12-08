import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { VariantNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { VariantNotFoundError } from "~/domain/Experiment/errors.js";
import type { VariantValidationError } from "~/domain/Experiment/errors.js";
import type { UpdateVariantInput } from "../types.js";
import type { VariantDto } from "../types.js";

export interface IUpdateVariantErrors {
    notFound: VariantNotFoundError;
    notAuthorized: VariantNotAuthorizedError;
    validation: VariantValidationError;
    domain: DomainError;
}

type UseCaseError = IUpdateVariantErrors[keyof IUpdateVariantErrors];

/**
 * Updates a variant: its name, status or page content.
 */
export interface IUpdateVariantUseCase {
    execute(id: string, input: UpdateVariantInput): Promise<Result<VariantDto, UseCaseError>>;
}

export const UpdateVariantUseCase = createAbstraction<IUpdateVariantUseCase>(
    "WebsiteBuilder/UpdateVariantUseCase"
);

export namespace UpdateVariantUseCase {
    export type Interface = IUpdateVariantUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<VariantDto, UseCaseError>>;
}
