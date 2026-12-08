import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IAuditLogRaw } from "~/types.js";
import type { IAuditLogsMeta } from "~/types.js";

export interface IListAuditLogsGatewayParams {
    where?: Record<string, unknown>;
    after?: string;
    sort?: "ASC" | "DESC";
    limit?: number;
}

export interface IListAuditLogsGatewayOutput {
    data: IAuditLogRaw[];
    meta: IAuditLogsMeta;
}

export interface IListAuditLogsGateway {
    execute(params: IListAuditLogsGatewayParams): Promise<IListAuditLogsGatewayOutput>;
}

export const ListAuditLogsGateway =
    createAbstraction<IListAuditLogsGateway>("ListAuditLogsGateway");

export namespace ListAuditLogsGateway {
    export type Interface = IListAuditLogsGateway;
    export type Params = IListAuditLogsGatewayParams;
    export type Output = IListAuditLogsGatewayOutput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListAuditLogsGatewayOutput>;
}
