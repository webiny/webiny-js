import { Tenant } from "~/shared/Tenant.js";
import { TenantDto } from "~/shared/Tenant.js";
import { TenantValues } from "~/shared/Tenant.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantPersistenceError } from "../../domain/errors.js";
import { UpdateTenantRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdateTenantInput } from "./abstractions.js";
import { Result } from "@webiny/feature/api";
import { EntryId } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/exports/api/cms/model";

/** Updates the tenant's entry in the CMS of the scope it's resolved in. */
class UpdateTenantRepository implements RepositoryAbstraction.Interface {
    constructor(
        private getModelUseCase: GetModelUseCase.Interface,
        private updateEntryUseCase: UpdateEntryUseCase.Interface
    ) {}

    async execute(
        id: string,
        input: UpdateTenantInput
    ): Promise<Result<Tenant, RepositoryAbstraction.Error>> {
        try {
            const entryId = EntryId.from(id);
            /* The parent is set when the entry is created (see KeepTenantParentOnEntryBeforeUpdate). */
            const { parent: _parent, ...values } = input;

            // Get the tenant model
            const modelResult = await this.getModelUseCase.execute(TENANT_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(
                    new TenantPersistenceError(
                        new Error(`Model "${TENANT_MODEL_ID}" was not found!`)
                    )
                );
            }

            /* The use case has read the entry (for the access check): it exists. */
            const updateResult = await this.updateEntryUseCase.execute(
                modelResult.value,
                entryId.toString(),
                { values }
            );

            if (updateResult.isFail()) {
                return Result.fail(new TenantPersistenceError(updateResult.error));
            }

            const updatedEntry = updateResult.value;

            const tenantDto: TenantDto = {
                id: updatedEntry.entryId,
                values: updatedEntry.values as TenantValues
            };

            return Result.ok(Tenant.from(tenantDto));
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error));
        }
    }
}

export default RepositoryAbstraction.createImplementation({
    implementation: UpdateTenantRepository,
    dependencies: [GetModelUseCase, UpdateEntryUseCase]
});
