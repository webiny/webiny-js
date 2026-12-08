import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { LayoutLockedError } from "~/domain/Layout/errors.js";
import type { LayoutNotAuthorizedError } from "~/domain/Layout/errors.js";
import type { LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { LayoutSlugTakenError } from "~/domain/Layout/errors.js";
import type { LayoutValidationError } from "~/domain/Layout/errors.js";
import type { Layout } from "../shared/abstractions.js";
import type { UpdateLayoutData } from "../shared/abstractions.js";

/**
 * The errors saving a layout can fail with. An error the API returns arrives as a `DomainError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IUpdateLayoutErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    validation: LayoutValidationError;
    locked: LayoutLockedError;
    slugTaken: LayoutSlugTakenError;
    domain: DomainError;
}

type UseCaseError = IUpdateLayoutErrors[keyof IUpdateLayoutErrors];

export interface IUpdateLayoutUseCase {
    // Save a draft revision. Resolves with the saved revision.
    execute(id: string, data: UpdateLayoutData): Promise<Result<Layout, UseCaseError>>;
}

export const UpdateLayoutUseCase = createAbstraction<IUpdateLayoutUseCase>(
    "WebsiteBuilder/UpdateLayoutUseCase"
);

export namespace UpdateLayoutUseCase {
    export type Interface = IUpdateLayoutUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Layout, UseCaseError>>;
}
