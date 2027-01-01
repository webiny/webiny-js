import { AuthenticatedIdentity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { TaskDataStatus } from "@webiny/api-core/features/task/TaskService/index.js";
import { ListTasksUseCase } from "@webiny/background-tasks/api/features/ListTasks/index.js";
import { GetDataSyncUseCase } from "@webiny/tenant-manager/api/features/DataSync/abstractions.js";
import { GetTenantByIdUseCase } from "@webiny/tenant-manager/api/features/GetTenantById/abstractions.js";
import { TenantMoveRunner } from "@webiny/tenant-manager/api/features/TenantMove/abstractions.js";
import { TenantMovesRepository } from "@webiny/tenant-manager/api/features/TenantMove/abstractions.js";
import { unwrap } from "../../tenantCopy/contract/cmsContent.js";

/* Added to the copy probe's actions. In the scope of the tenant they're called with. */
export const moveActions = {
    getEntryStorage: async (scope: TenantScope.Interface, { id }: { id: string }) => {
        const entry = await unwrap(scope.resolve(GetTenantByIdUseCase).execute(id));
        return entry.values.extensions.storage;
    },
    /* What somebody who is signed in to the tenant is told. */
    getDataSync: (scope: TenantScope.Interface) => {
        const person = new AuthenticatedIdentity({ id: "ann", type: "admin", displayName: "Ann" });
        return scope.resolve(IdentityContext).withIdentity(person, () => {
            return unwrap(scope.resolve(GetDataSyncUseCase).execute());
        });
    },
    where: async (scope: TenantScope.Interface) => scope.storage,
    /* In root's scope: what the move's task does in its next run, without waiting for it. */
    runMove: async (root: TenantScope.Interface, { id }: { id: string }) => {
        const move = await unwrap(root.resolve(TenantMovesRepository).getLatest(id));
        const runner = root.resolve(TenantMoveRunner);
        return unwrap(runner.run({ run: move!.run, shouldPause: () => false }));
    },
    /* Whether its task saved a place in the copy to go on from. */
    hasMovePlace: async (root: TenantScope.Interface, { id }: { id: string }) => {
        const move = await unwrap(root.resolve(TenantMovesRepository).getLatest(id));
        return move!.place.toDto() !== null;
    },
    countTasks: async (scope: TenantScope.Interface) => {
        const where = { taskStatus_in: [TaskDataStatus.PENDING, TaskDataStatus.RUNNING] };
        const listed = await unwrap(scope.resolve(ListTasksUseCase).execute({ where }));
        return listed.items.length;
    }
};
