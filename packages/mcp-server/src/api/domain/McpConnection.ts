import { Result } from "@webiny/feature/api";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import type { Identity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { Grant } from "@webiny/oauth/api/index.js";
import type { McpToolTenantError } from "./errors.js";
import { McpTenantArgument } from "./McpTenantArgument.js";
import type { McpTakenTenant } from "./McpTenantArgument.js";

// Where a call runs, and the arguments for the tool's own input schema.
export type McpCallTarget = McpTakenTenant;

/**
 * One request's MCP connection: the grant its token was checked against, and the tenants that grant
 * covers which still exist and are enabled, in the order the user ticked them. With one tenant every
 * call runs there; with several, every call names its tenant in a `tenant` argument.
 */
export class McpConnection {
    /*
     * The identity each tenant scope let this request's grant in as, so later work in the same scope
     * (a tool call in the tenant the protocol runs in) doesn't check access and load the user's
     * permissions again. Keyed by the scope, not the tenant: a scope rebuilt later in the request
     * hasn't seen the grant, so it checks it again.
     */
    private readonly admitted = new WeakMap<TenantScope.Interface, Identity>();

    private constructor(
        public readonly grant: Grant,
        public readonly tenants: readonly Tenant[],
        // `null` with a single tenant: no tool takes a `tenant` argument then.
        private readonly tenantArgument: McpTenantArgument | null
    ) {}

    static create(grant: Grant, tenants: readonly Tenant[]): McpConnection {
        const argument = tenants.length > 1 ? McpTenantArgument.for(tenants) : null;
        return new McpConnection(grant, tenants, argument);
    }

    /** A tool's input schema as this connection lists it: with the `tenant` argument when it takes one. */
    describeInput(schema: Tool["inputSchema"]): Tool["inputSchema"] {
        if (!this.tenantArgument) {
            return schema;
        }
        return this.tenantArgument.addTo(schema);
    }

    /** The identity `scope` let this connection in as earlier in this request, if it did. */
    admittedIn(scope: TenantScope.Interface): Identity | undefined {
        return this.admitted.get(scope);
    }

    admit(scope: TenantScope.Interface, identity: Identity): void {
        this.admitted.set(scope, identity);
    }

    /** Where a call runs, and the arguments its tool checks. */
    target(args: unknown): Result<McpCallTarget, McpToolTenantError> {
        if (!this.tenantArgument) {
            return Result.ok({ tenant: this.tenants[0], args });
        }

        return this.tenantArgument.take(args);
    }
}
