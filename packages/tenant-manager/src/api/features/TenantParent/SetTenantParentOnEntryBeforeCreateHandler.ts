import { EntryBeforeCreateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/events.js";
import { TenantContext } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantPath } from "@webiny/api-core/exports/api/tenancy.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/features/tenancy/GetTenantById/index.js";
import { TenantNotFoundError } from "~/api/domain/errors.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

/**
 * A tenant's parent is the tenant that created it. The Tenant Manager use cases set it to the
 * caller's tenant before they write the entry in root's CMS; an entry created any other way (root's
 * own CMS) is created by the tenant whose CMS it is.
 *
 * The entry also gets the tenant's path, the parent's path plus its id, so a tenant's descendants
 * are listed by a path prefix. The parent is a running tenant, so its record is in the catalog.
 */
class SetTenantParentOnEntryBeforeCreateHandler implements EntryBeforeCreateEventHandler.Interface {
    constructor(
        private tenantContext: TenantContext.Interface,
        private getTenantById: GetTenantByIdUseCase.Interface
    ) {}

    async handle(event: EntryBeforeCreateEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;

        if (model.modelId !== TENANT_MODEL_ID) {
            return;
        }

        if (!entry.values.parent) {
            entry.values.parent = this.tenantContext.getTenant().id;
        }

        const parentPath = await this.pathOf(entry.values.parent);
        entry.values.path = TenantPath.forNew(entry.entryId, parentPath).toString();
    }

    private async pathOf(tenantId: string): Promise<TenantPath> {
        const tenant = await this.getTenantById.execute(tenantId);
        const path = TenantPath.forParent(tenantId, tenant.isOk() ? tenant.value : null);
        if (!path) {
            throw new TenantNotFoundError(tenantId);
        }
        return path;
    }
}

export default EntryBeforeCreateEventHandler.createImplementation({
    implementation: SetTenantParentOnEntryBeforeCreateHandler,
    dependencies: [TenantContext, GetTenantByIdUseCase]
});
