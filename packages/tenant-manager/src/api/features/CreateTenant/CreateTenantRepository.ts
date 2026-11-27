import { Tenant, TenantValues } from "~/shared/Tenant.js";
import { TenantCreationError, TenantModelNotFoundError } from "../../domain/errors.js";
import { CreateTenantRepository as RepositoryAbstraction } from "./abstractions.js";
import { Result } from "@webiny/feature/api";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/exports/api/cms/model";
import { RootTenantCms } from "../RootTenantCms/abstractions.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

/** Creates the entry in root's CMS, whichever tenant creates the tenant. */
class CreateTenantRepository implements RepositoryAbstraction.Interface {
    constructor(private rootTenantCms: RootTenantCms.Interface) {}

    async execute(tenant: Tenant): Promise<Result<Tenant, RepositoryAbstraction.Error>> {
        try {
            return await this.rootTenantCms.run(async scope => {
                // Get the tenant model
                const modelResult = await scope.resolve(GetModelUseCase).execute(TENANT_MODEL_ID);
                if (modelResult.isFail()) {
                    return Result.fail(new TenantModelNotFoundError());
                }

                // Prepare tenant values with default isInstalled: false
                const tenantValues: TenantValues = {
                    name: tenant.values.name,
                    status: tenant.values.status,
                    description: tenant.values.description,
                    isInstalled: false,
                    parent: tenant.parent,
                    extensions: tenant.values.extensions || {}
                };

                // Create the tenant entry
                const createResult = await scope
                    .resolve(CreateEntryUseCase)
                    .execute(modelResult.value, {
                        id: tenant.id,
                        values: tenantValues
                    });

                if (createResult.isFail()) {
                    return Result.fail(new TenantCreationError(createResult.error));
                }

                return Result.ok(tenant);
            });
        } catch (error) {
            return Result.fail(new TenantCreationError(error as Error));
        }
    }
}

export default RepositoryAbstraction.createImplementation({
    implementation: CreateTenantRepository,
    dependencies: [RootTenantCms]
});
