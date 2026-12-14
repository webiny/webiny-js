import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuLanguageTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";

export interface CreateMenuInput {
    title: string;
    slug: string;
    language: string | null;
}

export interface ICreateMenuGateway {
    execute(input: CreateMenuInput): Promise<string>;
}

export const CreateMenuGateway = createAbstraction<ICreateMenuGateway>(
    "NavigationMenus/CreateMenuGateway"
);

export namespace CreateMenuGateway {
    export type Interface = ICreateMenuGateway;
    export type Params = CreateMenuInput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<string>;
}

export interface ICreateMenuRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    validation: NavigationMenuValidationError;
    slugTaken: NavigationMenuSlugTakenError;
    languageTaken: NavigationMenuLanguageTakenError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = ICreateMenuRepositoryErrors[keyof ICreateMenuRepositoryErrors];

export interface ICreateMenuRepository {
    execute(input: CreateMenuInput): Promise<Result<string, RepositoryError>>;
}

export const CreateMenuRepository = createAbstraction<ICreateMenuRepository>(
    "NavigationMenus/CreateMenuRepository"
);

export namespace CreateMenuRepository {
    export type Interface = ICreateMenuRepository;
    export type Params = CreateMenuInput;
    export type Error = RepositoryError;
    export type Return = Promise<Result<string, RepositoryError>>;
}

export interface ICreateMenuErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    validation: NavigationMenuValidationError;
    slugTaken: NavigationMenuSlugTakenError;
    languageTaken: NavigationMenuLanguageTakenError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = ICreateMenuErrors[keyof ICreateMenuErrors];

export interface ICreateMenuUseCase {
    execute(input: CreateMenuInput): Promise<Result<string, UseCaseError>>;
}

export const CreateMenuUseCase = createAbstraction<ICreateMenuUseCase>(
    "NavigationMenus/CreateMenuUseCase"
);

export namespace CreateMenuUseCase {
    export type Interface = ICreateMenuUseCase;
    export type Params = CreateMenuInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<string, UseCaseError>>;
}
