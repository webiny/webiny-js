import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { LayoutNotAuthorizedError } from "~/domain/Layout/errors.js";
import type { LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { Layout } from "../shared/abstractions.js";

/**
 * The errors listing layouts can fail with. An error the API returns arrives as a `DomainError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IListLayoutsErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListLayoutsErrors[keyof IListLayoutsErrors];

export interface IListLayoutsUseCase {
    // Load the latest revision of every layout: source layouts and their language versions. They're also kept in the repository's observable `layouts`.
    execute(): Promise<Result<Layout[], UseCaseError>>;
}

export const ListLayoutsUseCase = createAbstraction<IListLayoutsUseCase>(
    "WebsiteBuilder/ListLayoutsUseCase"
);

export namespace ListLayoutsUseCase {
    export type Interface = IListLayoutsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Layout[], UseCaseError>>;
}
