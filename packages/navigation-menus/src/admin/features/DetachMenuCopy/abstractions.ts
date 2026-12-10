import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    NavigationMenuDuplicatingError,
    NavigationMenuNotACopyError,
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuSlugTakenError,
    NavigationMenuValidationError
} from "~/admin/domain/errors.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";

// Gateway

export interface IDetachMenuCopyGateway {
    execute(menuId: string, slug: string): Promise<MenuGroupData>;
}

export const DetachMenuCopyGateway = createAbstraction<IDetachMenuCopyGateway>(
    "NavigationMenus/DetachMenuCopyGateway"
);

export namespace DetachMenuCopyGateway {
    export type Interface = IDetachMenuCopyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuGroupData>;
}

// Repository

export interface IDetachMenuCopyRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    slugTaken: NavigationMenuSlugTakenError;
    duplicating: NavigationMenuDuplicatingError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type RepositoryError = IDetachMenuCopyRepositoryErrors[keyof IDetachMenuCopyRepositoryErrors];

export interface IDetachMenuCopyRepository {
    execute(menuId: string, slug: string): Promise<Result<MenuGroupData, RepositoryError>>;
}

export const DetachMenuCopyRepository = createAbstraction<IDetachMenuCopyRepository>(
    "NavigationMenus/DetachMenuCopyRepository"
);

export namespace DetachMenuCopyRepository {
    export type Interface = IDetachMenuCopyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuGroupData, RepositoryError>>;
}

// Use Case

export interface IDetachMenuCopyErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    slugTaken: NavigationMenuSlugTakenError;
    duplicating: NavigationMenuDuplicatingError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type UseCaseError = IDetachMenuCopyErrors[keyof IDetachMenuCopyErrors];

export interface IDetachMenuCopyUseCase {
    execute(menuId: string, slug: string): Promise<Result<MenuGroupData, UseCaseError>>;
}

export const DetachMenuCopyUseCase = createAbstraction<IDetachMenuCopyUseCase>(
    "NavigationMenus/DetachMenuCopyUseCase"
);

export namespace DetachMenuCopyUseCase {
    export type Interface = IDetachMenuCopyUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuGroupData, UseCaseError>>;
}
