import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";

export interface DuplicateMenuGroupInput {
    menuId: string;
    slug: string;
    title: string;
}

export interface IDuplicateMenuGroupGateway {
    execute(input: DuplicateMenuGroupInput): Promise<MenuGroupData>;
}

export const DuplicateMenuGroupGateway = createAbstraction<IDuplicateMenuGroupGateway>(
    "NavigationMenus/DuplicateMenuGroupGateway"
);

export namespace DuplicateMenuGroupGateway {
    export type Interface = IDuplicateMenuGroupGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuGroupData>;
}

export interface IDuplicateMenuGroupRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    slugTaken: NavigationMenuSlugTakenError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type RepositoryError =
    IDuplicateMenuGroupRepositoryErrors[keyof IDuplicateMenuGroupRepositoryErrors];

export interface IDuplicateMenuGroupRepository {
    execute(input: DuplicateMenuGroupInput): Promise<Result<MenuGroupData, RepositoryError>>;
}

export const DuplicateMenuGroupRepository = createAbstraction<IDuplicateMenuGroupRepository>(
    "NavigationMenus/DuplicateMenuGroupRepository"
);

export namespace DuplicateMenuGroupRepository {
    export type Interface = IDuplicateMenuGroupRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuGroupData, RepositoryError>>;
}

export interface IDuplicateMenuGroupErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    slugTaken: NavigationMenuSlugTakenError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type UseCaseError = IDuplicateMenuGroupErrors[keyof IDuplicateMenuGroupErrors];

export interface IDuplicateMenuGroupUseCase {
    execute(input: DuplicateMenuGroupInput): Promise<Result<MenuGroupData, UseCaseError>>;
}

export const DuplicateMenuGroupUseCase = createAbstraction<IDuplicateMenuGroupUseCase>(
    "NavigationMenus/DuplicateMenuGroupUseCase"
);

export namespace DuplicateMenuGroupUseCase {
    export type Interface = IDuplicateMenuGroupUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuGroupData, UseCaseError>>;
}
