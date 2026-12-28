import { EventPublisher } from "~/features/eventPublisher/index.js";
import { createImplementation } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { UpdateTenantUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateTenantRepository } from "./abstractions.js";
import { TenantBeforeUpdateEvent, TenantAfterUpdateEvent } from "./events.js";
import type { Tenant } from "~/types/tenancy.js";
import { GetTenantByIdUseCase } from "~/features/tenancy/GetTenantById/index.js";
import { TenantStorageId } from "~/features/tenancy/TenantStorages/TenantStorageId.js";

class UpdateTenantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private getTenantById: GetTenantByIdUseCase.Interface,
        private eventPublisher: EventPublisher.Interface,
        private repository: UpdateTenantRepository.Interface
    ) {}

    async execute(id: string, data: Partial<Tenant>) {
        const result = await this.getTenantById.execute(id);

        if (result.isFail()) {
            return result;
        }
        const tenant = result.value;
        const storage = TenantStorageId.parse(tenant.settings?.storage);

        /* A tenant's place in the hierarchy is set when it's created and never changes. */
        const { id: _id, parent: _parent, path: _path, createdOn: _createdOn, ...changes } = data;
        const updateData = { ...changes, savedOn: new Date().toISOString() };

        await this.eventPublisher.publish(
            new TenantBeforeUpdateEvent({ tenant, inputData: data, updateData })
        );

        Object.assign(tenant, updateData);
        if (storage) {
            // New settings replace the old ones, and must not lose where the tenant's data is.
            tenant.settings = storage.recordIn(tenant.settings);
        }
        const updatedTenant = await this.repository.update(tenant);

        await this.eventPublisher.publish(
            new TenantAfterUpdateEvent({ tenant: updatedTenant, inputData: data })
        );

        return Result.ok(updatedTenant);
    }
}

export const UpdateTenantUseCase = createImplementation({
    abstraction: UseCaseAbstraction,
    implementation: UpdateTenantUseCaseImpl,
    dependencies: [GetTenantByIdUseCase, EventPublisher, UpdateTenantRepository]
});
