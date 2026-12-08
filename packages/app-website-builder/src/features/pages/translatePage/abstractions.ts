import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";
import type { PageTranslationError } from "~/domain/Page/errors.js";
import type { PageValidationError } from "~/domain/Page/errors.js";

export interface TranslatedPageDto {
    id: string;
}

//
// Use Case
//
export interface TranslatePageParams {
    id: string;
    languageCode: string;
    folderId: string;
}

export interface ITranslatePageErrors {
    notFound: PageNotFoundError;
    translation: PageTranslationError;
    validation: PageValidationError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ITranslatePageErrors[keyof ITranslatePageErrors];

export interface ITranslatePageUseCase {
    execute(params: TranslatePageParams): Promise<Result<TranslatedPageDto, UseCaseError>>;
}

export const TranslatePageUseCase = createAbstraction<ITranslatePageUseCase>(
    "WebsiteBuilder/TranslatePageUseCase"
);

export namespace TranslatePageUseCase {
    export type Interface = ITranslatePageUseCase;
    export type Params = TranslatePageParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<TranslatedPageDto, UseCaseError>>;
}

//
// Repository
//
export interface ITranslatePageRepositoryParams {
    pageId: string;
    languageCode: string;
    folderId: string;
}

export interface ITranslatePageRepositoryErrors {
    notFound: PageNotFoundError;
    translation: PageTranslationError;
    validation: PageValidationError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = ITranslatePageRepositoryErrors[keyof ITranslatePageRepositoryErrors];

export interface ITranslatePageRepository {
    execute(
        params: ITranslatePageRepositoryParams
    ): Promise<Result<TranslatedPageDto, RepositoryError>>;
}

export const TranslatePageRepository = createAbstraction<ITranslatePageRepository>(
    "WebsiteBuilder/TranslatePageRepository"
);

export namespace TranslatePageRepository {
    export type Interface = ITranslatePageRepository;
    export type Params = ITranslatePageRepositoryParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<TranslatedPageDto, RepositoryError>>;
}

//
// Gateway
//
export interface ITranslatePageGatewayParams {
    pageId: string;
    languageCode: string;
    folderId: string;
}

export interface ITranslatePageGateway {
    /**
     * Resolves with the translated page. Throws `GatewayError` on any failure, including an answer
     * with no page.
     */
    execute(params: ITranslatePageGatewayParams): Promise<TranslatedPageDto>;
}

export const TranslatePageGateway = createAbstraction<ITranslatePageGateway>(
    "WebsiteBuilder/TranslatePageGateway"
);

export namespace TranslatePageGateway {
    export type Interface = ITranslatePageGateway;
    export type Params = ITranslatePageGatewayParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<TranslatedPageDto>;
}
