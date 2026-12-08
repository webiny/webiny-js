import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { LayoutNotAuthorizedError } from "~/domain/Layout/errors.js";
import type { LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { Layout } from "../shared/abstractions.js";

/**
 * The errors loading a layout's revisions can fail with. An error the API returns arrives as a `DomainError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IGetLayoutRevisionsErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetLayoutRevisionsErrors[keyof IGetLayoutRevisionsErrors];

export interface IGetLayoutRevisionsUseCase {
    // Load all revisions of a layout. They're also kept in the repository (`getLoadedRevisions`).
    execute(entryId: string): Promise<Result<Layout[], UseCaseError>>;
}

export const GetLayoutRevisionsUseCase = createAbstraction<IGetLayoutRevisionsUseCase>(
    "WebsiteBuilder/GetLayoutRevisionsUseCase"
);

export namespace GetLayoutRevisionsUseCase {
    export type Interface = IGetLayoutRevisionsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Layout[], UseCaseError>>;
}
