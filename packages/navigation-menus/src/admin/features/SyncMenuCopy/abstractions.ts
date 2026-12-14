import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotACopyError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";

export interface ISyncMenuCopyGateway {
    execute(menuId: string): Promise<void>;
}

export const SyncMenuCopyGateway = createAbstraction<ISyncMenuCopyGateway>(
    "NavigationMenus/SyncMenuCopyGateway"
);

export namespace SyncMenuCopyGateway {
    export type Interface = ISyncMenuCopyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

export interface ISyncMenuCopyRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    domain: DomainError;
}

type RepositoryError = ISyncMenuCopyRepositoryErrors[keyof ISyncMenuCopyRepositoryErrors];

export interface ISyncMenuCopyRepository {
    execute(menuId: string): Promise<Result<void, RepositoryError>>;
}

export const SyncMenuCopyRepository = createAbstraction<ISyncMenuCopyRepository>(
    "NavigationMenus/SyncMenuCopyRepository"
);

export namespace SyncMenuCopyRepository {
    export type Interface = ISyncMenuCopyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

export interface ISyncMenuCopyErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    domain: DomainError;
}

type UseCaseError = ISyncMenuCopyErrors[keyof ISyncMenuCopyErrors];

export interface ISyncMenuCopyUseCase {
    execute(menuId: string): Promise<Result<void, UseCaseError>>;
}

export const SyncMenuCopyUseCase = createAbstraction<ISyncMenuCopyUseCase>(
    "NavigationMenus/SyncMenuCopyUseCase"
);

export namespace SyncMenuCopyUseCase {
    export type Interface = ISyncMenuCopyUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
