import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AuditLogPersistenceError, AuditLogsNotAuthorizedError } from "~/domain/errors.js";
import type { IAuditLog, IAuditLogsMeta } from "~/types.js";

export interface IListAuditLogsRepositoryParams {
    where?: Record<string, unknown>;
    after?: string;
    sort?: "ASC" | "DESC";
    limit?: number;
}

export interface IListAuditLogsRepositoryOutput {
    records: IAuditLog[];
    meta: IAuditLogsMeta;
}

export interface IListAuditLogsRepositoryErrors {
    notAuthorized: AuditLogsNotAuthorizedError;
    persistence: AuditLogPersistenceError;
    gateway: GatewayError;
}

type RepositoryError = IListAuditLogsRepositoryErrors[keyof IListAuditLogsRepositoryErrors];

export interface IListAuditLogsRepository {
    execute(
        params: IListAuditLogsRepositoryParams
    ): Promise<Result<IListAuditLogsRepositoryOutput, RepositoryError>>;
}

export const ListAuditLogsRepository =
    createAbstraction<IListAuditLogsRepository>("ListAuditLogsRepository");

export namespace ListAuditLogsRepository {
    export type Interface = IListAuditLogsRepository;
    export type Params = IListAuditLogsRepositoryParams;
    export type Output = IListAuditLogsRepositoryOutput;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IListAuditLogsRepositoryOutput, RepositoryError>>;
}
