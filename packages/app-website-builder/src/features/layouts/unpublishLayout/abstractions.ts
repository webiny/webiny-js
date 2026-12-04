import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    LayoutInUseError,
    LayoutNotAuthorizedError,
    LayoutNotFoundError
} from "~/domain/Layout/errors.js";
import type { Layout } from "../shared/abstractions.js";

/**
 * The errors unpublishing a layout can fail with. An error the API returns arrives as a `GatewayError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IUnpublishLayoutErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    inUse: LayoutInUseError;
    gateway: GatewayError;
}

type UseCaseError = IUnpublishLayoutErrors[keyof IUnpublishLayoutErrors];

export interface IUnpublishLayoutUseCase {
    // Unpublish a revision. Fails with `WebsiteBuilder/Layout/InUse` while pages use the layout.
    execute(id: string): Promise<Result<Layout, UseCaseError>>;
}

export const UnpublishLayoutUseCase = createAbstraction<IUnpublishLayoutUseCase>(
    "WebsiteBuilder/UnpublishLayoutUseCase"
);

export namespace UnpublishLayoutUseCase {
    export type Interface = IUnpublishLayoutUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Layout, UseCaseError>>;
}
