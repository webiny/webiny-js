import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface RebuildMenuInput {
    menuId: string;
}

type IRebuildMenuError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IRebuildMenuUseCase {
    execute(input: RebuildMenuInput): Promise<Result<void, IRebuildMenuError>>;
}

export const RebuildMenuUseCase = createAbstraction<IRebuildMenuUseCase>(
    "NavigationMenus/RebuildMenuUseCase"
);

export namespace RebuildMenuUseCase {
    export type Interface = IRebuildMenuUseCase;
    export type Input = RebuildMenuInput;
    export type Error = IRebuildMenuError;
}
