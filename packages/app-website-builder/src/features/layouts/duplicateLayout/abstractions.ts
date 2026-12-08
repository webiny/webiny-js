import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { LayoutNotAuthorizedError } from "~/domain/Layout/errors.js";
import type { LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { Layout } from "../shared/abstractions.js";

/**
 * The errors duplicating a layout can fail with. An error the API returns arrives as a `DomainError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IDuplicateLayoutErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IDuplicateLayoutErrors[keyof IDuplicateLayoutErrors];

export interface IDuplicateLayoutUseCase {
    // Duplicate a source layout into a new draft "Title (copy)", in the same language.
    execute(id: string): Promise<Result<Layout, UseCaseError>>;
}

export const DuplicateLayoutUseCase = createAbstraction<IDuplicateLayoutUseCase>(
    "WebsiteBuilder/DuplicateLayoutUseCase"
);

export namespace DuplicateLayoutUseCase {
    export type Interface = IDuplicateLayoutUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Layout, UseCaseError>>;
}
