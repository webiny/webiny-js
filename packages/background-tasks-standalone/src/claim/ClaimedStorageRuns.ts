import { Result } from "@webiny/feature/api";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { TenantStorageRuns } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { TenantStorageRunsNotReadError } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { TaskClaimHolder } from "~/domain/TaskClaimHolder.js";
import { TaskClaimKeys } from "~/domain/TaskClaimKeys.js";

const CLAIMS_PER_PAGE = 1000;

/* Nothing here ends an iteration that runs too long. Its claim lasts as long as it does. */
class ClaimedStorageRunsImpl implements TenantStorageRuns.Interface {
    public constructor(private readonly store: GlobalKeyValueStore.Interface) {}

    public async hasActive(tenantId: string, storage: string): TenantStorageRuns.Return {
        let cursor: string | undefined;
        do {
            const page = await this.store.list<string>({
                scope: TaskClaimKeys.SCOPE,
                collection: TaskClaimKeys.running(tenantId),
                limit: CLAIMS_PER_PAGE,
                cursor
            });
            if (page.isFail()) {
                return Result.fail(new TenantStorageRunsNotReadError(tenantId, page.error));
            }
            const { items } = page.value;
            if (items.some(({ value }) => TaskClaimHolder.parse(value).runsOn(storage))) {
                return Result.ok(true);
            }
            cursor = page.value.cursor ?? undefined;
        } while (cursor);
        return Result.ok(false);
    }
}

export const ClaimedStorageRuns = TenantStorageRuns.createImplementation({
    implementation: ClaimedStorageRunsImpl,
    dependencies: [GlobalKeyValueStore]
});
