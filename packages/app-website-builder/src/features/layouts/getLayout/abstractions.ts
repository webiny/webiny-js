import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { LayoutNotAuthorizedError, LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { Layout } from "../shared/abstractions.js";

/**
 * The errors loading a layout can fail with. An error the API returns arrives as a `GatewayError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IGetLayoutErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IGetLayoutErrors[keyof IGetLayoutErrors];

export interface IGetLayoutUseCase {
    // Load a layout revision by its revision id, or the latest revision by its entry id.
    execute(id: string): Promise<Result<Layout, UseCaseError>>;
}

export const GetLayoutUseCase = createAbstraction<IGetLayoutUseCase>(
    "WebsiteBuilder/GetLayoutUseCase"
);

export namespace GetLayoutUseCase {
    export type Interface = IGetLayoutUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Layout, UseCaseError>>;
}
