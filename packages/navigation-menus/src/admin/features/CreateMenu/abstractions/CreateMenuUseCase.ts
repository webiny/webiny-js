import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuLanguageTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { CreateMenuInput } from "./CreateMenuGateway.js";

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
