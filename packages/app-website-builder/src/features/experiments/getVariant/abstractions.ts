import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { VariantNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { VariantNotFoundError } from "~/domain/Experiment/errors.js";
import type { VariantContentDto } from "../types.js";

export interface IGetVariantErrors {
    notFound: VariantNotFoundError;
    notAuthorized: VariantNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetVariantErrors[keyof IGetVariantErrors];

/**
 * Loads a variant with its full, editable page content. Fails with `VariantNotFoundError` when there is no such variant.
 */
export interface IGetVariantUseCase {
    execute(id: string): Promise<Result<VariantContentDto, UseCaseError>>;
}

export const GetVariantUseCase = createAbstraction<IGetVariantUseCase>(
    "WebsiteBuilder/GetVariantUseCase"
);

export namespace GetVariantUseCase {
    export type Interface = IGetVariantUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<VariantContentDto, UseCaseError>>;
}
