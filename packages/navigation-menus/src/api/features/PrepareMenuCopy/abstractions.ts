import { createAbstraction, type Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { MappedNodeData } from "~/api/domain/MappedNodeData.js";
import type {
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError
} from "~/api/domain/errors.js";

export interface PrepareMenuCopyInput {
    menuId: string;
    language: string;
}

export interface PreparedMenuCopy {
    group: NavigationMenuGroup;
    source: NavigationMenu;
    sourceTree: NavigationMenuNode[];
    /** Id of the menu that already holds the language. */
    takenBy?: string;
    mapped: MappedNodeData;
    tree: NavigationMenuNode[];
}

type IPrepareMenuCopyError = NavigationMenuNotFoundError | NavigationMenuPersistenceError;

export interface IPrepareMenuCopy {
    execute(input: PrepareMenuCopyInput): Promise<Result<PreparedMenuCopy, IPrepareMenuCopyError>>;
}

export const PrepareMenuCopy = createAbstraction<IPrepareMenuCopy>(
    "NavigationMenus/PrepareMenuCopy"
);

export namespace PrepareMenuCopy {
    export type Interface = IPrepareMenuCopy;
    export type Input = PrepareMenuCopyInput;
    export type Error = IPrepareMenuCopyError;
}
