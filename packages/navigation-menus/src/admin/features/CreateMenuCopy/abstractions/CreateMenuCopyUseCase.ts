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
    execute(input: CreateMenuCopyInput): Promise<Result<CreatedMenuCopy, UseCaseError>>;
}

export const CreateMenuCopyUseCase = createAbstraction<ICreateMenuCopyUseCase>(
    "NavigationMenus/CreateMenuCopyUseCase"
);

export namespace CreateMenuCopyUseCase {
    export type Interface = ICreateMenuCopyUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CreatedMenuCopy, UseCaseError>>;
}
