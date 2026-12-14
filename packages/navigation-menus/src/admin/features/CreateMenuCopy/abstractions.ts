import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuDuplicatingError } from "~/admin/domain/errors.js";
import type { NavigationMenuLanguageTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";

export interface CreateMenuCopyInput {
    menuId: string;
    language: string;
    syncMode: SyncMode;
}

export interface ICreateMenuCopyGateway {
    execute(input: CreateMenuCopyInput): Promise<MenuWriteResult>;
}

export const CreateMenuCopyGateway = createAbstraction<ICreateMenuCopyGateway>(
    "NavigationMenus/CreateMenuCopyGateway"
);

export namespace CreateMenuCopyGateway {
    export type Interface = ICreateMenuCopyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuWriteResult>;
}

export interface ICreateMenuCopyRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    languageTaken: NavigationMenuLanguageTakenError;
    duplicating: NavigationMenuDuplicatingError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type RepositoryError = ICreateMenuCopyRepositoryErrors[keyof ICreateMenuCopyRepositoryErrors];

export interface ICreateMenuCopyRepository {
    execute(input: CreateMenuCopyInput): Promise<Result<MenuWriteResult, RepositoryError>>;
}

export const CreateMenuCopyRepository = createAbstraction<ICreateMenuCopyRepository>(
    "NavigationMenus/CreateMenuCopyRepository"
);

export namespace CreateMenuCopyRepository {
    export type Interface = ICreateMenuCopyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuWriteResult, RepositoryError>>;
}

export interface ICreateMenuCopyErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    languageTaken: NavigationMenuLanguageTakenError;
    duplicating: NavigationMenuDuplicatingError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type UseCaseError = ICreateMenuCopyErrors[keyof ICreateMenuCopyErrors];

export interface ICreateMenuCopyUseCase {
    execute(input: CreateMenuCopyInput): Promise<Result<MenuWriteResult, UseCaseError>>;
}

export const CreateMenuCopyUseCase = createAbstraction<ICreateMenuCopyUseCase>(
    "NavigationMenus/CreateMenuCopyUseCase"
);

export namespace CreateMenuCopyUseCase {
    export type Interface = ICreateMenuCopyUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuWriteResult, UseCaseError>>;
}
