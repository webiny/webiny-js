import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { LayoutNotAuthorizedError, LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { LayoutSettings } from "../shared/abstractions.js";

/**
 * The errors setting the default layout can fail with. An error the API returns arrives as a `GatewayError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface ISetDefaultLayoutErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = ISetDefaultLayoutErrors[keyof ISetDefaultLayoutErrors];

export interface ISetDefaultLayoutUseCase {
    // Set the layout new pages get (a published source layout's entry id), or clear it with `null`.
    execute(entryId: string | null): Promise<Result<LayoutSettings, UseCaseError>>;
}

export const SetDefaultLayoutUseCase = createAbstraction<ISetDefaultLayoutUseCase>(
    "WebsiteBuilder/SetDefaultLayoutUseCase"
);

export namespace SetDefaultLayoutUseCase {
    export type Interface = ISetDefaultLayoutUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<LayoutSettings, UseCaseError>>;
}
