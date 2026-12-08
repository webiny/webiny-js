import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { LayoutInUseError } from "~/domain/Layout/errors.js";
import type { LayoutNotAuthorizedError } from "~/domain/Layout/errors.js";
import type { LayoutNotFoundError } from "~/domain/Layout/errors.js";

/**
 * The errors deleting a layout can fail with. An error the API returns arrives as a `DomainError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IDeleteLayoutErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    inUse: LayoutInUseError;
    domain: DomainError;
}

type UseCaseError = IDeleteLayoutErrors[keyof IDeleteLayoutErrors];

export interface IDeleteLayoutUseCase {
    // Delete a layout with all its revisions. A source layout's language versions are deleted with it. Fails with `WebsiteBuilder/Layout/InUse` while it's in use.
    execute(entryId: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteLayoutUseCase = createAbstraction<IDeleteLayoutUseCase>(
    "WebsiteBuilder/DeleteLayoutUseCase"
);

export namespace DeleteLayoutUseCase {
    export type Interface = IDeleteLayoutUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
