import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    LayoutInUseError,
    LayoutNotAuthorizedError,
    LayoutNotFoundError
} from "~/domain/Layout/errors.js";

/**
 * The errors deleting a layout revision can fail with. An error the API returns arrives as a `GatewayError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IDeleteLayoutRevisionErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    inUse: LayoutInUseError;
    gateway: GatewayError;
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
