import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { VariantNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { VariantNotFoundError } from "~/domain/Experiment/errors.js";

export interface IDeleteVariantErrors {
    notFound: VariantNotFoundError;
    notAuthorized: VariantNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IDeleteVariantErrors[keyof IDeleteVariantErrors];

/**
 * Deletes a variant.
 */
export interface IDeleteVariantUseCase {
    execute(id: string): Promise<Result<boolean, UseCaseError>>;
}

export const DeleteVariantUseCase = createAbstraction<IDeleteVariantUseCase>(
    "WebsiteBuilder/DeleteVariantUseCase"
);

export namespace DeleteVariantUseCase {
    export type Interface = IDeleteVariantUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
