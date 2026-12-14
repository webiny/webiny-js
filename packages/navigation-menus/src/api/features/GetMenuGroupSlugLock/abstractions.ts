import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";

export interface IGetMenuGroupSlugLockUseCase {
    /** True once the group was ever built; a failed read counts as locked. */
    execute(groupId: string): Promise<Result<boolean, NavigationMenuNotAuthorizedError>>;
}

export const GetMenuGroupSlugLockUseCase = createAbstraction<IGetMenuGroupSlugLockUseCase>(
    "NavigationMenus/GetMenuGroupSlugLockUseCase"
);

export namespace GetMenuGroupSlugLockUseCase {
    export type Interface = IGetMenuGroupSlugLockUseCase;
    export type Error = NavigationMenuNotAuthorizedError;
}
