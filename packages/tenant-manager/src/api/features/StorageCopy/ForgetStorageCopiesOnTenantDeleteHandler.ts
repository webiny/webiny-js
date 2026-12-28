import { TenantBeforeDeleteEventHandler } from "@webiny/api-core/exports/api/tenancy.js";
import { StorageCopiesRepository } from "./abstractions.js";

/*
 * Another tenant can get the same id later, and must not be switched to the data of this one. So a
 * tenant whose copy can't be forgotten isn't deleted.
 */
class ForgetStorageCopiesOnTenantDeleteHandlerImpl
    implements TenantBeforeDeleteEventHandler.Interface
{
    public constructor(private readonly copies: StorageCopiesRepository.Interface) {}

    public async handle(event: TenantBeforeDeleteEventHandler.Event): Promise<void> {
        const forgotten = await this.copies.forgetTenant(event.payload.tenant.id);
        if (forgotten.isFail()) {
            throw forgotten.error;
        }
    }
}

export const ForgetStorageCopiesOnTenantDeleteHandler =
    TenantBeforeDeleteEventHandler.createImplementation({
        implementation: ForgetStorageCopiesOnTenantDeleteHandlerImpl,
        dependencies: [StorageCopiesRepository]
    });
