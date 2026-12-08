import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Page } from "~/domain/Page/Page.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";
import type { PagePersistenceError } from "~/domain/Page/errors.js";

export interface UnpublishPageParams {
    id: string;
}

// Use Case

export interface IUnpublishPageErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    persistence: PagePersistenceError;
    domain: DomainError;
}

type UseCaseError = IUnpublishPageErrors[keyof IUnpublishPageErrors];

export interface IUnpublishPageUseCase {
    execute(params: UnpublishPageParams): Promise<Result<void, UseCaseError>>;
}

export const UnpublishPageUseCase = createAbstraction<IUnpublishPageUseCase>(
    "WebsiteBuilder/UnpublishPageUseCase"
);

export namespace UnpublishPageUseCase {
    export type Interface = IUnpublishPageUseCase;
    export type Params = UnpublishPageParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IUnpublishPageRepositoryErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    persistence: PagePersistenceError;
    domain: DomainError;
}

type RepositoryError = IUnpublishPageRepositoryErrors[keyof IUnpublishPageRepositoryErrors];

export interface IUnpublishPageRepository {
    execute(page: Page): Promise<Result<void, RepositoryError>>;
}

export const UnpublishPageRepository = createAbstraction<IUnpublishPageRepository>(
    "WebsiteBuilder/UnpublishPageRepository"
);

export namespace UnpublishPageRepository {
    export type Interface = IUnpublishPageRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IUnpublishPageGateway {
    /**
     * Resolves with the unpublished page, or `null` when the API returned no page and no error.
     * Throws `GatewayError` on any failure.
     */
    execute(id: string): Promise<PageGatewayDto | null>;
}

export const UnpublishPageGateway = createAbstraction<IUnpublishPageGateway>(
    "WebsiteBuilder/UnpublishPageGateway"
);

export namespace UnpublishPageGateway {
    export type Interface = IUnpublishPageGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<PageGatewayDto | null>;
}
