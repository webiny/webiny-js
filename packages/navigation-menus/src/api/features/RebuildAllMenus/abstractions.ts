import { createAbstraction, type Result } from "@webiny/feature/api";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuPersistenceError
} from "~/api/domain/errors.js";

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
