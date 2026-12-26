import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { AuthenticatedIdentity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { Grant } from "@webiny/oauth/api/index.js";
import { RecordAuditLogUseCase } from "~/features/RecordAuditLog/abstractions.js";
import { OAuthAuditRecorder as Abstraction } from "./abstractions.js";

class OAuthAuditRecorderImpl implements Abstraction.Interface {
    constructor(
        private tenantScopes: TenantScopes.Interface,
        private recordAuditLog: RecordAuditLogUseCase.Interface,
        private identityContext: IdentityContext.Interface,
        private logger: Logger.Interface
    ) {}

    async record(grant: Grant, tenantIds: string[], entry: Abstraction.Entry): Promise<void> {
        try {
            const tenants = await this.loadTenants(tenantIds);
            if (tenants.length === 0) {
                await this.recordAs(grant, null, this.identityContext, this.recordAuditLog, entry);
                return;
            }
            for (const tenant of tenants) {
                await this.tenantScopes.withTenant(tenant, scope => {
                    return this.recordIn(scope, grant, tenant, entry);
                });
            }
        } catch (error) {
            this.logger.error(
                { error, grantId: grant.id, action: entry.audit.action.type },
                "Could not record an audit log for an OAuth connection."
            );
        }
    }

    private recordIn(
        scope: TenantScope.Interface,
        grant: Grant,
        tenant: Tenant,
        entry: Abstraction.Entry
    ): Promise<void> {
        return this.recordAs(
            grant,
            tenant.id,
            scope.resolve(IdentityContext),
            scope.resolve(RecordAuditLogUseCase),
            entry
        );
    }

    private async recordAs(
        grant: Grant,
        tenantId: string | null,
        identityContext: IdentityContext.Interface,
        recordAuditLog: RecordAuditLogUseCase.Interface,
        entry: Abstraction.Entry
    ): Promise<void> {
        const write = async () => {
            const result = await recordAuditLog.execute({
                ...entry,
                entityId: grant.id
            });
            if (result.isFail()) {
                throw result.error;
            }
        };

        const identity = identityContext.getIdentity();
        if (identity && !identity.isAnonymous()) {
            await write();
            return;
        }
        // Nobody signed in: the connection's client, acting for its user.
        const tenant = tenantId ?? grant.tenants.toArray()[0];
        const asUser = new AuthenticatedIdentity(grant.toIdentityData(tenant));
        await identityContext.withIdentity(asUser, write);
    }

    // The tenants that still exist and are enabled: a deleted one has nowhere to keep a log.
    private async loadTenants(ids: string[]): Promise<Tenant[]> {
        const tenants = await this.tenantScopes.withRootTenant(root => {
            const getTenant = root.resolve(GetTenantByIdUseCase);
            return Promise.all(
                ids.map(async id => {
                    if (id === root.tenant.id) {
                        return root.tenant;
                    }
                    const result = await getTenant.execute(id);
                    return result.isOk() ? result.value : null;
                })
            );
        });
        return tenants.filter((tenant): tenant is Tenant => {
            return !!tenant && tenant.status !== "disabled";
        });
    }
}

export const OAuthAuditRecorder = Abstraction.createImplementation({
    implementation: OAuthAuditRecorderImpl,
    dependencies: [TenantScopes, RecordAuditLogUseCase, IdentityContext, Logger]
});
