import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { MenuWriteBase } from "~/api/domain/MenuWriteBase.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuChangedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

type IGetWriteBaseRepositoryError = NavigationMenuChangedError | NavigationMenuPersistenceError;

export interface IGetWriteBaseRepository {
    execute(
        base: MenuWriteBase
    ): Promise<Result<CmsEntry<NavigationMenuValues>, IGetWriteBaseRepositoryError>>;
}

export const GetWriteBaseRepository = createAbstraction<IGetWriteBaseRepository>(
    "NavigationMenus/GetWriteBaseRepository"
);

export namespace GetWriteBaseRepository {
    export type Interface = IGetWriteBaseRepository;
    export type Error = IGetWriteBaseRepositoryError;
}
