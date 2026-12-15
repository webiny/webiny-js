import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuLanguageTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { CreateMenuInput } from "./CreateMenuGateway.js";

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
