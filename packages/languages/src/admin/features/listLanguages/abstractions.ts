import { IListCache } from "@webiny/app-admin/features/listCache/index.js";
import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { LanguagePersistenceError } from "~/admin/domain/errors.js";

//
// DTO
//
export interface LanguageDto {
    id: string;
    code: string;
    name: string;
    direction?: "ltr" | "rtl";
    isDefault?: boolean;
    enabled?: boolean;
}

//
// Cache
//
export const LanguagesCache = createAbstraction<IListCache<LanguageDto>>(
    "Languages/LanguagesCache"
);

export namespace LanguagesCache {
    export type Interface = IListCache<LanguageDto>;
}

//
// UseCase
//
export interface IListLanguagesErrors {
    persistence: LanguagePersistenceError;
    domain: DomainError;
}

type UseCaseError = IListLanguagesErrors[keyof IListLanguagesErrors];

export interface IListLanguagesUseCase {
    execute(): Promise<Result<LanguageDto[], UseCaseError>>;
}

export const ListLanguagesUseCase = createAbstraction<IListLanguagesUseCase>(
    "Languages/ListLanguagesUseCase"
);

export namespace ListLanguagesUseCase {
    export type Interface = IListLanguagesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<LanguageDto[], UseCaseError>>;
}

//
// Repository
//
export interface IListLanguagesRepositoryErrors {
    persistence: LanguagePersistenceError;
    domain: DomainError;
}

type RepositoryError = IListLanguagesRepositoryErrors[keyof IListLanguagesRepositoryErrors];

export interface IListLanguagesRepository {
    execute(): Promise<Result<LanguageDto[], RepositoryError>>;
    /** Reads the languages already loaded into the cache; it never calls the API. */
    getLanguages(): LanguageDto[];
}

export const ListLanguagesRepository = createAbstraction<IListLanguagesRepository>(
    "Languages/ListLanguagesRepository"
);

export namespace ListLanguagesRepository {
    export type Interface = IListLanguagesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<LanguageDto[], RepositoryError>>;
}

//
// Gateway
//
export interface IListLanguagesGateway {
    execute(): Promise<LanguageDto[]>;
}

export const ListLanguagesGateway = createAbstraction<IListLanguagesGateway>(
    "Languages/ListLanguagesGateway"
);

export namespace ListLanguagesGateway {
    export type Interface = IListLanguagesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<LanguageDto[]>;
}
