import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { DashboardLayoutData } from "../types.js";
import type { DashboardNotAuthenticatedError } from "../errors.js";
import type { DashboardPersistenceError } from "../errors.js";
import type { DashboardValidationError } from "../errors.js";

export interface ISaveDashboardLayoutErrors {
    notAuthenticated: DashboardNotAuthenticatedError;
    validation: DashboardValidationError;
    persistence: DashboardPersistenceError;
    domain: DomainError;
}

type SaveError = ISaveDashboardLayoutErrors[keyof ISaveDashboardLayoutErrors];

export interface ISaveDashboardLayoutUseCase {
    execute(userId: string, layout: DashboardLayoutData): Promise<Result<void, SaveError>>;
}

export const SaveDashboardLayoutUseCase = createAbstraction<ISaveDashboardLayoutUseCase>(
    "SaveDashboardLayoutUseCase"
);

export namespace SaveDashboardLayoutUseCase {
    export type Interface = ISaveDashboardLayoutUseCase;
    export type Error = SaveError;
    export type Return = Promise<Result<void, SaveError>>;
}
