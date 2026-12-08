import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";
import type { PageRevision } from "~/domain/PageRevision/PageRevision.js";
import type { PageRevisionGatewayDto } from "./PageRevisionGatewayDto.js";

// Use Case

export interface GetPageRevisionsParams {
    entryId: string;
}

export interface IGetPageRevisionsErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetPageRevisionsErrors[keyof IGetPageRevisionsErrors];

export interface IGetPageRevisionsUseCase {
    execute(params: GetPageRevisionsParams): Promise<Result<PageRevision[], UseCaseError>>;
}

export const GetPageRevisionsUseCase = createAbstraction<IGetPageRevisionsUseCase>(
    "WebsiteBuilder/GetPageRevisionsUseCase"
);

export namespace GetPageRevisionsUseCase {
    export type Interface = IGetPageRevisionsUseCase;
    export type Params = GetPageRevisionsParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<PageRevision[], UseCaseError>>;
}

// Repository

export interface IGetPageRevisionsRepositoryErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetPageRevisionsRepositoryErrors[keyof IGetPageRevisionsRepositoryErrors];

export interface IGetPageRevisionsRepository {
    execute(pageId: string): Promise<Result<PageRevision[], RepositoryError>>;
}

export const GetPageRevisionsRepository = createAbstraction<IGetPageRevisionsRepository>(
    "WebsiteBuilder/GetPageRevisionsRepository"
);

export namespace GetPageRevisionsRepository {
    export type Interface = IGetPageRevisionsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<PageRevision[], RepositoryError>>;
}

// Gateway

export interface IGetPageRevisionsGateway {
    /**
     * Resolves with the page's revisions, or `null` when the API returned no list and no error.
     * Throws `GatewayError` on any failure.
     */
    execute(pageId: string): Promise<PageRevisionGatewayDto[] | null>;
}

export const GetPageRevisionsGateway = createAbstraction<IGetPageRevisionsGateway>(
    "WebsiteBuilder/GetPageRevisionsGateway"
);

export namespace GetPageRevisionsGateway {
    export type Interface = IGetPageRevisionsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<PageRevisionGatewayDto[] | null>;
}
