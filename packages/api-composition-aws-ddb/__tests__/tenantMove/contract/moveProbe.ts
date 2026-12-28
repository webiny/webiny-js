import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/abstractions.js";
import { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { TaskDataStatus } from "@webiny/api-core/features/task/TaskService/index.js";
import { ListTasksUseCase } from "@webiny/background-tasks/api/features/ListTasks/index.js";
import { StorageCopyKeys } from "@webiny/tenant-manager/api/domain/StorageCopyKeys.js";
import { GetTenantByIdUseCase } from "@webiny/tenant-manager/api/features/GetTenantById/abstractions.js";
import { unwrap } from "../../tenantCopy/contract/cmsContent.js";

/* Added to the copy probe's actions. In the scope of the tenant they're called with. */
export const moveActions = {
    getEntryStorage: async (scope: TenantScope.Interface, { id }: { id: string }) => {
        const entry = await unwrap(scope.resolve(GetTenantByIdUseCase).execute(id));
        return entry.values.extensions.storage;
    },
    where: async (scope: TenantScope.Interface) => scope.storage,
    /* As if the copy had last saved its place a while ago. */
    makeCopySilent: async (
        scope: TenantScope.Interface,
        { copyId, minutes }: { copyId: string; minutes: number }
    ) => {
        const store = scope.resolve(GlobalKeyValueStore);
        const key = StorageCopyKeys.place(copyId);
        const saved = await unwrap(store.get<{ place: unknown }>(key));
        const savedOn = new Date(Date.now() - minutes * 60_000).toISOString();
        await unwrap(store.set(key, { ...saved, savedOn }));
    },
    getCopyStage: async (scope: TenantScope.Interface, { copyId }: { copyId: string }) => {
        const store = scope.resolve(GlobalKeyValueStore);
        const saved = await store.get<any>(StorageCopyKeys.place(copyId));
        if (saved.isFail()) {
            return null;
        }
        const { place } = saved.value;
        return place.checkpoint?.stage ?? place.stage;
    },
    countTasks: async (scope: TenantScope.Interface) => {
        const where = { taskStatus_in: [TaskDataStatus.PENDING, TaskDataStatus.RUNNING] };
        const listed = await unwrap(scope.resolve(ListTasksUseCase).execute({ where }));
        return listed.items.length;
    }
};
