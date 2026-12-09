import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError,
    NavigationMenuStaleError,
    NavigationMenuValidationError
} from "~/admin/domain/errors.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { MenuEditToken, MenuWriteResult } from "~/admin/domain/MenuDetails.js";

export interface UpdateMenuInput {
    menuId: string;
    token: MenuEditToken;
    title?: string;
    tree: EditorNode[];
    settings?: Record<string, unknown>;
}

// Gateway

export interface IUpdateMenuGateway {
    execute(input: UpdateMenuInput): Promise<MenuWriteResult>;
}

export const UpdateMenuGateway = createAbstraction<IUpdateMenuGateway>(
    "NavigationMenus/UpdateMenuGateway"
);

export namespace UpdateMenuGateway {
    export type Interface = IUpdateMenuGateway;
    export type Params = UpdateMenuInput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuWriteResult>;
}

// Repository

export interface IUpdateMenuRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IUpdateMenuRepositoryErrors[keyof IUpdateMenuRepositoryErrors];

export interface IUpdateMenuRepository {
    execute(input: UpdateMenuInput): Promise<Result<MenuWriteResult, RepositoryError>>;
}

export const UpdateMenuRepository = createAbstraction<IUpdateMenuRepository>(
    "NavigationMenus/UpdateMenuRepository"
);

export namespace UpdateMenuRepository {
    export type Interface = IUpdateMenuRepository;
    export type Params = UpdateMenuInput;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuWriteResult, RepositoryError>>;
}

// Use Case

export interface IUpdateMenuErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IUpdateMenuErrors[keyof IUpdateMenuErrors];

export interface IUpdateMenuUseCase {
    execute(input: UpdateMenuInput): Promise<Result<MenuWriteResult, UseCaseError>>;
}

export const UpdateMenuUseCase = createAbstraction<IUpdateMenuUseCase>(
    "NavigationMenus/UpdateMenuUseCase"
);

export namespace UpdateMenuUseCase {
    export type Interface = IUpdateMenuUseCase;
    export type Params = UpdateMenuInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuWriteResult, UseCaseError>>;
}
