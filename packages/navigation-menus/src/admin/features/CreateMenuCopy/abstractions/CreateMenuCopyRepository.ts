import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuDuplicatingError } from "~/admin/domain/errors.js";
import type { NavigationMenuLanguageTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { CreatedMenuCopy } from "./CreateMenuCopyGateway.js";
import type { CreateMenuCopyInput } from "./CreateMenuCopyGateway.js";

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
    execute(input: CreateMenuCopyInput): Promise<Result<CreatedMenuCopy, RepositoryError>>;
}

export const CreateMenuCopyRepository = createAbstraction<ICreateMenuCopyRepository>(
    "NavigationMenus/CreateMenuCopyRepository"
);

export namespace CreateMenuCopyRepository {
    export type Interface = ICreateMenuCopyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CreatedMenuCopy, RepositoryError>>;
}
