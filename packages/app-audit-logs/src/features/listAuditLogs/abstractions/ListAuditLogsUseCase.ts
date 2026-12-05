import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AuditLogPersistenceError, AuditLogsNotAuthorizedError } from "~/domain/errors.js";
import type { IAuditLog, IAuditLogsMeta } from "~/types.js";

export interface IListAuditLogsUseCaseParams {
    where?: Record<string, unknown>;
    after?: string;
    sort?: "ASC" | "DESC";
    limit?: number;
}

export interface IListAuditLogsUseCaseOutput {
    records: IAuditLog[];
    meta: IAuditLogsMeta;
}

export interface IListAuditLogsErrors {
    notAuthorized: AuditLogsNotAuthorizedError;
    persistence: AuditLogPersistenceError;
    gateway: GatewayError;
}

type UseCaseError = IListAuditLogsErrors[keyof IListAuditLogsErrors];

export interface IListAuditLogsUseCase {
    execute(
        params: IListAuditLogsUseCaseParams
    ): Promise<Result<IListAuditLogsUseCaseOutput, UseCaseError>>;
}

export const ListAuditLogsUseCase =
    createAbstraction<IListAuditLogsUseCase>("ListAuditLogsUseCase");

export namespace ListAuditLogsUseCase {
    export type Interface = IListAuditLogsUseCase;
    export type Params = IListAuditLogsUseCaseParams;
    export type Output = IListAuditLogsUseCaseOutput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListAuditLogsUseCaseOutput, UseCaseError>>;
}
