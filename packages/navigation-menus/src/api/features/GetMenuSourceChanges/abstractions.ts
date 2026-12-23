import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { MenuNodeSetting } from "~/api/domain/MenuSourceChanges.js";
import type { MenuSourceChangeKind } from "~/api/domain/MenuSourceChanges.js";
import type { NavigationMenuNotACopyError } from "~/api/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

type IGetMenuSourceChangesError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuNotACopyError
    | NavigationMenuPersistenceError;

export interface ISourceChange {
    kind: MenuSourceChangeKind;
    sourceNodeId: string;
    nodeId?: string;
    title?: string;
    settings?: MenuNodeSetting[];
    fieldLabels?: string[];
}

export interface IGetMenuSourceChangesUseCase {
    execute(menuId: string): Promise<Result<ISourceChange[], IGetMenuSourceChangesError>>;
}

export const GetMenuSourceChangesUseCase = createAbstraction<IGetMenuSourceChangesUseCase>(
    "NavigationMenus/GetMenuSourceChangesUseCase"
);

export namespace GetMenuSourceChangesUseCase {
    export type Interface = IGetMenuSourceChangesUseCase;
    export type Output = ISourceChange[];
    export type Error = IGetMenuSourceChangesError;
}
