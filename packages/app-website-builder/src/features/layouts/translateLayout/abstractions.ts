import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    LayoutNotAuthorizedError,
    LayoutNotFoundError,
    LayoutTranslationError
} from "~/domain/Layout/errors.js";
import type { Layout } from "../shared/abstractions.js";

/**
 * The errors translating a layout can fail with. An error the API returns arrives as a `GatewayError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface ITranslateLayoutErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    translation: LayoutTranslationError;
    gateway: GatewayError;
}

type UseCaseError = ITranslateLayoutErrors[keyof ITranslateLayoutErrors];

export interface ITranslateLayoutUseCase {
    // Create the language version of a source layout in `language`, as a draft.
    execute(id: string, language: string): Promise<Result<Layout, UseCaseError>>;
}

export const TranslateLayoutUseCase = createAbstraction<ITranslateLayoutUseCase>(
    "WebsiteBuilder/TranslateLayoutUseCase"
);

export namespace TranslateLayoutUseCase {
    export type Interface = ITranslateLayoutUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Layout, UseCaseError>>;
}
