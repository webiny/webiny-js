import { Result } from "@webiny/feature/api";
import { Tenant } from "~/shared/Tenant.js";
import { TenantDto } from "~/shared/Tenant.js";
import { TenantValues } from "~/shared/Tenant.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantModelNotFoundError } from "../../domain/errors.js";
import { TenantNotFoundError } from "../../domain/errors.js";
import { TenantPersistenceError } from "../../domain/errors.js";
import { GetTenantByIdRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/abstractions.js";
import { EntryId } from "@webiny/api-headless-cms/domain/contentEntry/EntryId.js";

/** Reads a tenant's entry from the CMS of the scope it's resolved in. */
class GetTenantByIdRepository implements RepositoryAbstraction.Interface {
    constructor(
        private getModelUseCase: GetModelUseCase.Interface,
        private getEntryByIdUseCase: GetEntryByIdUseCase.Interface
    ) {}

    async execute(id: string): Promise<Result<Tenant, RepositoryAbstraction.Error>> {
        try {
            const entryId = EntryId.from(id);

            // Get the tenant model
            const modelResult = await this.getModelUseCase.execute(TENANT_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(new TenantModelNotFoundError());
            }

            // Get the tenant entry
            const entryResult = await this.getEntryByIdUseCase.execute<TenantValues>(
                modelResult.value,
                entryId.toString()
            );
            if (entryResult.isFail()) {
                return Result.fail(new TenantNotFoundError(id));
            }

            const tenantEntry = entryResult.value;

            const tenantDto: TenantDto = {
                id: tenantEntry.entryId,
                values: tenantEntry.values
            };

            return Result.ok(Tenant.from(tenantDto));
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error as Error));
        }
    }
}

export default RepositoryAbstraction.createImplementation({
    implementation: GetTenantByIdRepository,
    dependencies: [GetModelUseCase, GetEntryByIdUseCase]
});
