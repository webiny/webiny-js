import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError
} from "~/admin/domain/errors.js";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";

// Gateway

export interface IListSettingPlaceholdersGateway {
    execute(key: string, context: Record<string, unknown> | null): Promise<SettingPlaceholder[]>;
}

export const ListSettingPlaceholdersGateway = createAbstraction<IListSettingPlaceholdersGateway>(
    "NavigationMenus/ListSettingPlaceholdersGateway"
);

export namespace ListSettingPlaceholdersGateway {
    export type Interface = IListSettingPlaceholdersGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<SettingPlaceholder[]>;
}

// Repository

export interface IListSettingPlaceholdersRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IListSettingPlaceholdersRepositoryErrors[keyof IListSettingPlaceholdersRepositoryErrors];

export interface IListSettingPlaceholdersRepository {
    execute(
        key: string,
        context: Record<string, unknown> | null
    ): Promise<Result<SettingPlaceholder[], RepositoryError>>;
}

export const ListSettingPlaceholdersRepository =
    createAbstraction<IListSettingPlaceholdersRepository>(
        "NavigationMenus/ListSettingPlaceholdersRepository"
    );

export namespace ListSettingPlaceholdersRepository {
    export type Interface = IListSettingPlaceholdersRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<SettingPlaceholder[], RepositoryError>>;
}

// Use Case

export interface IListSettingPlaceholdersErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListSettingPlaceholdersErrors[keyof IListSettingPlaceholdersErrors];

export interface IListSettingPlaceholdersUseCase {
    execute(
        key: string,
        context: Record<string, unknown> | null
    ): Promise<Result<SettingPlaceholder[], UseCaseError>>;
}

export const ListSettingPlaceholdersUseCase = createAbstraction<IListSettingPlaceholdersUseCase>(
    "NavigationMenus/ListSettingPlaceholdersUseCase"
);

export namespace ListSettingPlaceholdersUseCase {
    export type Interface = IListSettingPlaceholdersUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<SettingPlaceholder[], UseCaseError>>;
}
