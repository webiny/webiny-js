import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { LayoutInUseError } from "~/domain/Layout/errors.js";
import type { LayoutNotAuthorizedError } from "~/domain/Layout/errors.js";
import type { LayoutNotFoundError } from "~/domain/Layout/errors.js";

/**
 * The errors deleting a layout revision can fail with. An error the API returns arrives as a `DomainError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IDeleteLayoutRevisionErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    inUse: LayoutInUseError;
    domain: DomainError;
}

type UseCaseError = IDeleteLayoutRevisionErrors[keyof IDeleteLayoutRevisionErrors];

export interface IDeleteLayoutRevisionUseCase {
    // Delete a revision. Fails with `WebsiteBuilder/Layout/InUse` for the published revision of a layout in use.
    execute(id: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteLayoutRevisionUseCase = createAbstraction<IDeleteLayoutRevisionUseCase>(
    "WebsiteBuilder/DeleteLayoutRevisionUseCase"
);

export namespace DeleteLayoutRevisionUseCase {
    export type Interface = IDeleteLayoutRevisionUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
