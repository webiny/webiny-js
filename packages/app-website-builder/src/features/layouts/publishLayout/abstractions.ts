import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { LayoutNotAuthorizedError } from "~/domain/Layout/errors.js";
import type { LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { LayoutValidationError } from "~/domain/Layout/errors.js";
import type { Layout } from "../shared/abstractions.js";

/**
 * The errors publishing a layout can fail with. An error the API returns arrives as a `DomainError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IPublishLayoutErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    validation: LayoutValidationError;
    domain: DomainError;
}

type UseCaseError = IPublishLayoutErrors[keyof IPublishLayoutErrors];

export interface IPublishLayoutUseCase {
    // Publish a revision. The previously published revision of the layout is unpublished.
    execute(id: string): Promise<Result<Layout, UseCaseError>>;
}

export const PublishLayoutUseCase = createAbstraction<IPublishLayoutUseCase>(
    "WebsiteBuilder/PublishLayoutUseCase"
);

export namespace PublishLayoutUseCase {
    export type Interface = IPublishLayoutUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Layout, UseCaseError>>;
}
