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
    /** The linked copy node; none for `added`. */
    nodeId?: string;
    /** The source title; the copy node's title for `removed`. */
    title?: string;
    /** For `settings` only, in form order. */
    settings?: MenuNodeSetting[];
    /** For `settings` only: the changed custom fields' labels, the id for an unknown field. */
    fieldLabels?: string[];
}

export interface IGetMenuSourceChangesUseCase {
    /** What changed in the group's published root since the copy's last sync; `[]` when nothing is published. */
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
