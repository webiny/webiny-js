import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FingerprintChange } from "~/api/domain/FingerprintChange.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface CodeChangesStatus {
    builtMenus: number;
    outdatedMenus: number;
    changes: FingerprintChange[];
    truncated: boolean;
}

type IGetCodeChangesError = NavigationMenuNotAuthorizedError | NavigationMenuPersistenceError;

export interface IGetCodeChangesUseCase {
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
