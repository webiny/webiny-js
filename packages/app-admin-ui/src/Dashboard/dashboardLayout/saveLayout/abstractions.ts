import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { DashboardLayoutData } from "../types.js";
import type {
    DashboardNotAuthenticatedError,
    DashboardPersistenceError,
    DashboardValidationError
} from "../errors.js";

export interface ISaveDashboardLayoutErrors {
    notAuthenticated: DashboardNotAuthenticatedError;
    validation: DashboardValidationError;
    persistence: DashboardPersistenceError;
    gateway: GatewayError;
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
