import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WbVariant } from "~/domain/variant/abstractions.js";
import type { VariantNotAuthorizedError } from "~/domain/variant/errors.js";
import type { VariantNotFoundError } from "~/domain/variant/errors.js";
import type { VariantPersistenceError } from "~/domain/variant/errors.js";

export interface IGetVariantByIdUseCase {
    execute(id: string): Promise<Result<WbVariant, UseCaseError>>;
}

export interface IGetVariantByIdUseCaseErrors {
    notAuthorized: VariantNotAuthorizedError;
    notFound: VariantNotFoundError;
    persistence: VariantPersistenceError;
}

type UseCaseError = IGetVariantByIdUseCaseErrors[keyof IGetVariantByIdUseCaseErrors];

/** Retrieve a variant by ID. */
export const GetVariantByIdUseCase = createAbstraction<IGetVariantByIdUseCase>(
    "Wb/GetVariantByIdUseCase"
);

export namespace GetVariantByIdUseCase {
    export type Interface = IGetVariantByIdUseCase;
    export type Return = Promise<Result<WbVariant, UseCaseError>>;
    export type Error = UseCaseError;
    export type Variant = WbVariant;
}
