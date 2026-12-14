import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditorLoad } from "~/admin/domain/MenuEditorLoad.js";

/** The three fields of the editor's load document, as the API answers them. */
export interface LoadMenuEditorDto {
    menu: MenuDetails | null;
    copies: MenuCopiesData | null;
    buildStatus: MenuBuildStatus | null;
}

export interface ILoadMenuEditorGateway {
    execute(menuId: string, revision: string): Promise<LoadMenuEditorDto>;
}

export const LoadMenuEditorGateway = createAbstraction<ILoadMenuEditorGateway>(
    "NavigationMenus/LoadMenuEditorGateway"
);

export namespace LoadMenuEditorGateway {
    export type Interface = ILoadMenuEditorGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<LoadMenuEditorDto>;
}

export interface ILoadMenuEditorRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = ILoadMenuEditorRepositoryErrors[keyof ILoadMenuEditorRepositoryErrors];

export interface ILoadMenuEditorRepository {
    execute(menuId: string, revision: string): Promise<Result<MenuEditorLoad, RepositoryError>>;
}

export const LoadMenuEditorRepository = createAbstraction<ILoadMenuEditorRepository>(
    "NavigationMenus/LoadMenuEditorRepository"
);

export namespace LoadMenuEditorRepository {
    export type Interface = ILoadMenuEditorRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuEditorLoad, RepositoryError>>;
}

export interface ILoadMenuEditorErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = ILoadMenuEditorErrors[keyof ILoadMenuEditorErrors];

export interface ILoadMenuEditorUseCase {
    execute(menuId: string, revision: string): Promise<Result<MenuEditorLoad, UseCaseError>>;
}

export const LoadMenuEditorUseCase = createAbstraction<ILoadMenuEditorUseCase>(
    "NavigationMenus/LoadMenuEditorUseCase"
);

export namespace LoadMenuEditorUseCase {
    export type Interface = ILoadMenuEditorUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuEditorLoad, UseCaseError>>;
}
