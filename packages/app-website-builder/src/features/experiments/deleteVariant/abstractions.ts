import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    VariantNotAuthorizedError,
    VariantNotFoundError
} from "~/domain/Experiment/errors.js";

export interface IDeleteVariantErrors {
    notFound: VariantNotFoundError;
    notAuthorized: VariantNotAuthorizedError;
    gateway: GatewayError;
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
