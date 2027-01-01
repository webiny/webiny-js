import { TenantBeforeDeleteEventHandler } from "~/features/tenancy/DeleteTenant/abstractions.js";
import { CatchUpProgressRepository } from "./abstractions.js";

/* Another tenant can get the same id later, and its tasks must not wait for this one's data. */
class ForgetCatchUpOnTenantDeleteHandlerImpl implements TenantBeforeDeleteEventHandler.Interface {
    public constructor(private readonly repository: CatchUpProgressRepository.Interface) {}

    public async handle(event: TenantBeforeDeleteEventHandler.Event): Promise<void> {
        const { id } = event.payload.tenant;
        const progress = await this.repository.get(id);
        if (progress.isFail()) {
            throw progress.error;
        }
        if (!progress.value) {
            return;
        }
        const forgotten = await this.repository.forget(id, progress.value);
        if (forgotten.isFail()) {
            throw forgotten.error;
        }
    }
}

export const ForgetCatchUpOnTenantDeleteHandler =
    TenantBeforeDeleteEventHandler.createImplementation({
        implementation: ForgetCatchUpOnTenantDeleteHandlerImpl,
        dependencies: [CatchUpProgressRepository]
    });
