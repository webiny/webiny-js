import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { AuthenticateGrantUseCase } from "@webiny/oauth/api/index.js";
import type { McpConnection } from "~/api/domain/McpConnection.js";

/**
 * Runs MCP work in one of a connection's tenants, as the connection's user: it enters the tenant's
 * scope, lets the grant in there (`AuthenticateGrantUseCase`, which loads the user's permissions in
 * that tenant), and runs `cb` with that identity. Fails without running `cb` when the user can no
 * longer do anything in the tenant, so a tool call there gets an error while the connection's other
 * tenants keep working.
 */
export interface IMcpCallScope {
    run<T>(
        connection: McpConnection,
        tenant: Tenant,
        cb: (scope: TenantScope.Interface) => Promise<T>
    ): Promise<Result<T, AuthenticateGrantUseCase.Error>>;
}

export const McpCallScope = createAbstraction<IMcpCallScope>("Mcp/CallScope");

export namespace McpCallScope {
    export type Interface = IMcpCallScope;
    export type Error = AuthenticateGrantUseCase.Error;
}
