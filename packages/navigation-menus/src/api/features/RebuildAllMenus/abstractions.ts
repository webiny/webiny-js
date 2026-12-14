import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

type IRebuildAllMenusError = NavigationMenuNotAuthorizedError | NavigationMenuPersistenceError;

export interface IRebuildAllMenusUseCase {
    execute(): Promise<Result<void, IRebuildAllMenusError>>;
}

export const RebuildAllMenusUseCase = createAbstraction<IRebuildAllMenusUseCase>(
    "NavigationMenus/RebuildAllMenusUseCase"
);

export namespace RebuildAllMenusUseCase {
    export type Interface = IRebuildAllMenusUseCase;
    export type Error = IRebuildAllMenusError;
}
