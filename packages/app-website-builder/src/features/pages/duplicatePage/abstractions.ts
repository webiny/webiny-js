import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Page } from "~/domain/Page/Page.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";
import type { PageValidationError } from "~/domain/Page/errors.js";

export interface DuplicatePageParams {
    id: string;
}

// Use Case

export interface IDuplicatePageErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    validation: PageValidationError;
    domain: DomainError;
}

type UseCaseError = IDuplicatePageErrors[keyof IDuplicatePageErrors];

export interface IDuplicatePageUseCase {
    execute(params: DuplicatePageParams): Promise<Result<Page, UseCaseError>>;
}

export const DuplicatePageUseCase = createAbstraction<IDuplicatePageUseCase>(
    "WebsiteBuilder/DuplicatePageUseCase"
);
export namespace DuplicatePageUseCase {
    export type Interface = IDuplicatePageUseCase;
    export type Params = DuplicatePageParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Page, UseCaseError>>;
}

// Repository

export interface IDuplicatePageRepositoryErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    validation: PageValidationError;
    domain: DomainError;
}

type RepositoryError = IDuplicatePageRepositoryErrors[keyof IDuplicatePageRepositoryErrors];

export interface IDuplicatePageRepository {
    execute(page: Page): Promise<Result<Page, RepositoryError>>;
}

export const DuplicatePageRepository = createAbstraction<IDuplicatePageRepository>(
    "WebsiteBuilder/DuplicatePageRepository"
);
export namespace DuplicatePageRepository {
    export type Interface = IDuplicatePageRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Page, RepositoryError>>;
}

// Gateway

export interface IDuplicatePageGateway {
    /**
     * Resolves with the duplicate, or `null` when the API returned no page and no error.
     * Throws `GatewayError` on any failure.
     */
    execute(id: string): Promise<PageGatewayDto | null>;
}

export const DuplicatePageGateway = createAbstraction<IDuplicatePageGateway>(
    "WebsiteBuilder/DuplicatePageGateway"
);
export namespace DuplicatePageGateway {
    export type Interface = IDuplicatePageGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<PageGatewayDto | null>;
}
