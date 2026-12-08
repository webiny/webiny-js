import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { LayoutNotAuthorizedError } from "~/domain/Layout/errors.js";
import type { LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { Layout } from "../shared/abstractions.js";

/**
 * The errors loading the layout a page renders in can fail with. An error the API returns arrives as a `DomainError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IGetPageLayoutErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetPageLayoutErrors[keyof IGetPageLayoutErrors];

export interface IGetPageLayoutUseCase {
    // The published layout a page is rendered in: the published version in the page's language, else the published source layout. `layoutId` is the source layout's entry id (the page's `properties.layout`). Fails with `LayoutNotFoundError` when no published layout renders the page.
    execute(layoutId: string, language: string | null): Promise<Result<Layout, UseCaseError>>;
}

export const GetPageLayoutUseCase = createAbstraction<IGetPageLayoutUseCase>(
    "WebsiteBuilder/GetPageLayoutUseCase"
);

export namespace GetPageLayoutUseCase {
    export type Interface = IGetPageLayoutUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Layout, UseCaseError>>;
}
