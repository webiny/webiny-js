import { Result } from "@webiny/feature/api";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { McpToolTenantError } from "./errors.js";

// The input name MCP adds to every tool when a connection covers several tenants.
export const TENANT_ARGUMENT = "tenant";

export interface McpTakenTenant {
    // The tenant the call runs in.
    tenant: Tenant;
    // The arguments without `tenant`: what the tool's own input schema checks.
    args: unknown;
}

type InputSchema = Tool["inputSchema"];

/**
 * The `tenant` argument of a connection that covers several tenants: every tool gets it, required
 * and limited to the connection's tenants, and each call runs in the tenant it names. Tool
 * definitions never see it: it is added to their schema in `tools/list` and taken out of the
 * arguments before their own input check.
 */
export class McpTenantArgument {
    private constructor(private readonly tenants: readonly Tenant[]) {}

    static for(tenants: readonly Tenant[]): McpTenantArgument {
        return new McpTenantArgument(tenants);
    }

    /** `tool`'s input schema with the required `tenant` property added. */
    addTo(schema: InputSchema): InputSchema {
        const required = schema.required ?? [];
        const property = {
            type: "string",
            enum: this.tenants.map(tenant => tenant.id),
            description: `The id of the tenant to run this in. This connection covers: ${this.describeTenants()}. Call getCurrentSession to see them.`
        };
        return {
            ...schema,
            properties: { ...schema.properties, [TENANT_ARGUMENT]: property },
            required: [...required, TENANT_ARGUMENT]
        };
    }

    /** The tenant a call names, and its arguments without it. Missing or not covered is refused. */
    take(args: unknown): Result<McpTakenTenant, McpToolTenantError> {
        const values: Record<string, unknown> =
            args !== null && typeof args === "object" ? { ...args } : {};
        const tenantId = values[TENANT_ARGUMENT];
        delete values[TENANT_ARGUMENT];

        if (typeof tenantId !== "string" || tenantId === "") {
            return Result.fail(
                new McpToolTenantError(
                    `"${TENANT_ARGUMENT}" is required: this connection covers several tenants. Pass one of: ${this.describeTenants()}.`
                )
            );
        }
        const tenant = this.tenants.find(candidate => candidate.id === tenantId);
        if (!tenant) {
            return Result.fail(
                new McpToolTenantError(
                    `This connection doesn't cover tenant "${tenantId}". Pass one of: ${this.describeTenants()}.`
                )
            );
        }
        return Result.ok({ tenant, args: values });
    }

    // "root (Root), acme (Acme)".
    private describeTenants(): string {
        return this.tenants.map(tenant => `${tenant.id} (${tenant.name})`).join(", ");
    }
}
