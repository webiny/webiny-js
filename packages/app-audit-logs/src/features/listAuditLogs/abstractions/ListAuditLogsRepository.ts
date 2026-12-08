import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { AuditLogPersistenceError } from "~/domain/errors.js";
import type { AuditLogsNotAuthorizedError } from "~/domain/errors.js";
import type { IAuditLog } from "~/types.js";
import type { IAuditLogsMeta } from "~/types.js";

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
    domain: DomainError;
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
