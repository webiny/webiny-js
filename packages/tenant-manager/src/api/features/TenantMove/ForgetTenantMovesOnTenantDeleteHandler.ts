import { TenantBeforeDeleteEventHandler } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantMovesRepository } from "./abstractions.js";

/*
 * Another tenant can get the same id later, and a move of this one must not go on with it. So a tenant
 * whose move can't be forgotten isn't deleted.
 */
class ForgetTenantMovesOnTenantDeleteHandlerImpl
    implements TenantBeforeDeleteEventHandler.Interface
{
    public constructor(private readonly moves: TenantMovesRepository.Interface) {}

    public async handle(event: TenantBeforeDeleteEventHandler.Event): Promise<void> {
        const forgotten = await this.moves.forgetTenant(event.payload.tenant.id);
        if (forgotten.isFail()) {
            throw forgotten.error;
        }
    }
}

export const ForgetTenantMovesOnTenantDeleteHandler =
    TenantBeforeDeleteEventHandler.createImplementation({
        implementation: ForgetTenantMovesOnTenantDeleteHandlerImpl,
        dependencies: [TenantMovesRepository]
    });
