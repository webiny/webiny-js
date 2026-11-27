import { Tenant, TenantDto, TenantValues } from "~/shared/Tenant.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantPersistenceError } from "../../domain/errors.js";
import {
    UpdateTenantRepository as RepositoryAbstraction,
    UpdateTenantInput
} from "./abstractions.js";
import { Result } from "@webiny/feature/api";
import { EntryId } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/exports/api/cms/model";
import { RootTenantCms } from "../RootTenantCms/abstractions.js";

/** Updates the entry in root's CMS, where every tenant's entry is. */
class UpdateTenantRepository implements RepositoryAbstraction.Interface {
    constructor(private rootTenantCms: RootTenantCms.Interface) {}

    async execute(
        id: string,
        input: UpdateTenantInput
    ): Promise<Result<Tenant, RepositoryAbstraction.Error>> {
        try {
            const entryId = EntryId.from(id);
            /* The parent is set when the entry is created (see KeepTenantParentOnEntryBeforeUpdate). */
            const { parent: _parent, ...values } = input;

            return await this.rootTenantCms.run(async scope => {
                // Get the tenant model
                const modelResult = await scope.resolve(GetModelUseCase).execute(TENANT_MODEL_ID);
                if (modelResult.isFail()) {
                    return Result.fail(
                        new TenantPersistenceError(
                            new Error(`Model "${TENANT_MODEL_ID}" was not found!`)
                        )
                    );
                }

                /* The use case has read the entry (for the access check): it exists. */
                const updateResult = await scope
                    .resolve(UpdateEntryUseCase)
                    .execute(modelResult.value, entryId.toString(), {
                        values
                    });

                if (updateResult.isFail()) {
                    return Result.fail(new TenantPersistenceError(updateResult.error));
                }

                const updatedEntry = updateResult.value;

                const tenantDto: TenantDto = {
                    id: updatedEntry.entryId,
                    values: updatedEntry.values as TenantValues
                };

                return Result.ok(Tenant.from(tenantDto));
            });
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error));
        }
    }
}

export default RepositoryAbstraction.createImplementation({
    implementation: UpdateTenantRepository,
    dependencies: [RootTenantCms]
});
