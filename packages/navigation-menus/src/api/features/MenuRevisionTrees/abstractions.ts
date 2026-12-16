import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IMenuRevisionTreesRepository {
    /**
     * Source trees (`toSourceTree`) of the menu's revisions whose `MenuTreeHash` is one of the
     * given hashes, keyed by hash. One read of all revisions; a hash no revision has is absent.
     */
    findByTreeHashes(
        menuId: string,
        hashes: string[]
    ): Promise<Result<Map<string, NavigationMenuNode[]>, NavigationMenuPersistenceError>>;
}

export const MenuRevisionTreesRepository = createAbstraction<IMenuRevisionTreesRepository>(
    "NavigationMenus/MenuRevisionTreesRepository"
);

export namespace MenuRevisionTreesRepository {
    export type Interface = IMenuRevisionTreesRepository;
}
