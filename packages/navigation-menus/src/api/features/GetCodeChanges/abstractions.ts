import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FingerprintChange } from "~/api/features/BuildFingerprint/abstractions.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface CodeChangesStatus {
    /** Scanned builds whose menu is published. */
    builtMenus: number;
    /** Of those, the builds with a non-empty diff. */
    outdatedMenus: number;
    /** The union per part: names merged, unique and sorted. */
    changes: FingerprintChange[];
    /** More builds exist than `MAX_CODE_CHANGE_SCAN`. */
    truncated: boolean;
}

type IGetCodeChangesError = NavigationMenuNotAuthorizedError | NavigationMenuPersistenceError;

export interface IGetCodeChangesUseCase {
    /** One page of builds and their published menus (two batched reads), then one current fingerprint. */
    execute(): Promise<Result<CodeChangesStatus, IGetCodeChangesError>>;
}

export const GetCodeChangesUseCase = createAbstraction<IGetCodeChangesUseCase>(
    "NavigationMenus/GetCodeChangesUseCase"
);

export namespace GetCodeChangesUseCase {
    export type Interface = IGetCodeChangesUseCase;
    export type Output = CodeChangesStatus;
    export type Error = IGetCodeChangesError;
}
