import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";
import type { PageValidationError } from "~/domain/Page/errors.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";

// Use Case

export interface UpdatePageRevisionDescriptionParams {
    id: string;
    revisionDescription: string | undefined;
}

export interface IUpdatePageRevisionDescriptionErrors {
    notFound: PageNotFoundError;
    validation: PageValidationError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError =
    IUpdatePageRevisionDescriptionErrors[keyof IUpdatePageRevisionDescriptionErrors];

export interface IUpdatePageRevisionDescriptionUseCase {
    execute(params: UpdatePageRevisionDescriptionParams): Promise<Result<void, UseCaseError>>;
}

export const UpdatePageRevisionDescriptionUseCase =
    createAbstraction<IUpdatePageRevisionDescriptionUseCase>(
        "WebsiteBuilder/UpdatePageRevisionDescriptionUseCase"
    );

export namespace UpdatePageRevisionDescriptionUseCase {
    export type Interface = IUpdatePageRevisionDescriptionUseCase;
    export type Params = UpdatePageRevisionDescriptionParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IUpdatePageRevisionDescriptionRepositoryErrors {
    notFound: PageNotFoundError;
    validation: PageValidationError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IUpdatePageRevisionDescriptionRepositoryErrors[keyof IUpdatePageRevisionDescriptionRepositoryErrors];

export interface IUpdatePageRevisionDescriptionRepository {
    execute(
        id: string,
        revisionDescription: string | undefined
    ): Promise<Result<void, RepositoryError>>;
}

export const UpdatePageRevisionDescriptionRepository =
    createAbstraction<IUpdatePageRevisionDescriptionRepository>(
        "WebsiteBuilder/UpdatePageRevisionDescriptionRepository"
    );

export namespace UpdatePageRevisionDescriptionRepository {
    export type Interface = IUpdatePageRevisionDescriptionRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IUpdatePageRevisionDescriptionGateway {
    /**
     * Resolves with the updated revision, or `null` when the API returned no page and no error.
     * Throws `GatewayError` on any failure.
     */
    execute(id: string, revisionDescription: string | undefined): Promise<PageGatewayDto | null>;
}

export const UpdatePageRevisionDescriptionGateway =
    createAbstraction<IUpdatePageRevisionDescriptionGateway>(
        "WebsiteBuilder/UpdatePageRevisionDescriptionGateway"
    );

export namespace UpdatePageRevisionDescriptionGateway {
    export type Interface = IUpdatePageRevisionDescriptionGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<PageGatewayDto | null>;
}
