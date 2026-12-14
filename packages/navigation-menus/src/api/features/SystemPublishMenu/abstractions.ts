import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

type ISystemPublishMenuError = NavigationMenuNotFoundError | NavigationMenuPersistenceError;

export interface ISystemPublishMenuUseCase {
    /** Internal: no permission check, no stale check, no build trigger. `revisionId` is `<menuId>#<version>`. */
    execute(revisionId: string): Promise<Result<NavigationMenu, ISystemPublishMenuError>>;
}

export const SystemPublishMenuUseCase = createAbstraction<ISystemPublishMenuUseCase>(
    "NavigationMenus/SystemPublishMenuUseCase"
);

export namespace SystemPublishMenuUseCase {
    export type Interface = ISystemPublishMenuUseCase;
    export type Error = ISystemPublishMenuError;
}
