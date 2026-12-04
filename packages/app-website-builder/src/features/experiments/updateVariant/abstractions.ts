import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    VariantNotAuthorizedError,
    VariantNotFoundError,
    VariantValidationError
} from "~/domain/Experiment/errors.js";
import type { UpdateVariantInput, VariantDto } from "../types.js";

export interface IUpdateVariantErrors {
    notFound: VariantNotFoundError;
    notAuthorized: VariantNotAuthorizedError;
    validation: VariantValidationError;
    gateway: GatewayError;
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
