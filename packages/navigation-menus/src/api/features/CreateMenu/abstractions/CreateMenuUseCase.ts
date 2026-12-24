import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface CreateMenuInput {
    title: string;
    slug: string;
    language?: string;
    tree?: NavigationMenuNode[];
}

type ICreateMenuError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuSlugTakenError
    | NavigationMenuPersistenceError;

export interface ICreateMenuUseCase {
    execute(input: CreateMenuInput): Promise<Result<NavigationMenuWriteResult, ICreateMenuError>>;
}

export const CreateMenuUseCase = createAbstraction<ICreateMenuUseCase>(
    "NavigationMenus/CreateMenuUseCase"
);

export namespace CreateMenuUseCase {
    export type Interface = ICreateMenuUseCase;
    export type Input = CreateMenuInput;
    export type Error = ICreateMenuError;
}
