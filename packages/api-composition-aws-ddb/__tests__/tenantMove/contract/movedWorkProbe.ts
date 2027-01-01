import { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { CatchUpKeys } from "@webiny/api-core/domain/tenancy/CatchUpKeys.js";
import { CatchUpProgress } from "@webiny/api-core/domain/tenancy/CatchUpProgress.js";
import type { CatchUpWaitData } from "@webiny/api-core/domain/tenancy/CatchUpWait.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/abstractions.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { TenancyStorageOperations } from "@webiny/api-core/features/tenancy/shared/storageOperations.js";
import { CatchUpProgressRepository } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { TenantCatchUpRounds } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import "@webiny/background-tasks/api/features/TaskController/augmentation.js";
import { DeleteTaskUseCase } from "@webiny/background-tasks/api/features/DeleteTask/index.js";
import { GetTaskUseCase } from "@webiny/background-tasks/api/features/GetTask/index.js";
import { ListTaskLogsUseCase } from "@webiny/background-tasks/api/features/ListTaskLogs/index.js";
import { SchedulePublishEntryUseCase } from "@webiny/api-headless-cms-scheduler/features/SchedulePublishEntryUseCase/abstractions.js";
import { CancelScheduledActionUseCase } from "@webiny/api-scheduler/features/CancelScheduledAction/index.js";
import { UnpublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/abstractions.js";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { createEntry } from "../../tenantCopy/contract/cmsContent.js";
import { getModel } from "../../tenantCopy/contract/cmsContent.js";
import { unwrap } from "../../tenantCopy/contract/cmsContent.js";

type Scope = TenantScope.Interface;

const PROBE_TASK = "probeTask";
const COPY_ID = "copy";

export interface ProbeTaskInput {
    /* Their ids start with it. */
    prefix: string;
    items: number;
    next?: number;
}

const shift = (time: string | null, ms: number) => {
    return time && new Date(Date.parse(time) - ms).toISOString();
};

/*
 * A background task that writes one entry per run, and the actions a test moves its tenant with. The
 * actions that catch up run in root's scope, with the moved tenant's `id`.
 */
export const createMovedWorkProbe = () => {
    /* Runs in the middle of a run, after its entry was written. */
    const hooks: { duringRun: ((item: number) => Promise<void>) | null } = { duringRun: null };

    class ProbeTaskHandlerImpl implements TaskHandler.Interface<ProbeTaskInput> {
        public constructor(private readonly scope: Scope) {}

        public async run({ input, controller }: TaskHandler.RunParams<ProbeTaskInput>) {
            const { prefix, items, next = 1 } = input;
            const article = await getModel(this.scope, "article");
            await createEntry(this.scope, article, `${prefix}-${next}`);
            if (hooks.duringRun) {
                await hooks.duringRun(next);
                await createEntry(this.scope, article, `${prefix}-${next}-late`);
            }
            await controller.logger.info({ message: `Wrote ${next}.` });
            if (next === items) {
                return controller.response.done();
            }
            return controller.response.continue({ ...input, next: next + 1 });
        }
    }

    const ProbeTaskHandler = TaskHandler.createImplementation({
        implementation: ProbeTaskHandlerImpl,
        dependencies: [TenantScope]
    });

    class ProbeTask implements TaskDefinition.Interface<ProbeTaskInput> {
        public readonly id = PROBE_TASK;
        public readonly title = "Writes entries";
        // One per item: a run that only waits must not count.
        public readonly maxIterations = 5;
        public readonly databaseLogs = true;
        public readonly selfCleanup = "never" as const;
        public readonly handler = ProbeTaskHandler;
    }

    const extension = createRegisterExtensionPlugin(({ container }) => {
        container.register(
            TaskDefinition.createImplementation({ implementation: ProbeTask, dependencies: [] })
        );
    });

    const actions = {
        startTask: async (scope: Scope, input: ProbeTaskInput) => {
            const { prefix, items } = input;
            const trigger = scope.resolve(TaskService).trigger<ProbeTaskInput>({
                definition: PROBE_TASK,
                input: { prefix, items }
            });
            return (await unwrap(trigger)).id;
        },
        getTask: async (scope: Scope, { id }: { id: string }) => {
            const { taskStatus, iterations } = await unwrap(
                scope.resolve(GetTaskUseCase).execute(id)
            );
            const list = scope.resolve(ListTaskLogsUseCase);
            const { items } = await unwrap(list.execute({ where: { task: id }, limit: 100 }));
            const written = items.flatMap(log => log.items.map(({ message }) => message));
            const logs = written.filter(message => message.startsWith("Wrote")).sort();
            return { taskStatus, iterations, logs };
        },
        deleteTask: async (scope: Scope, { id }: { id: string }) => {
            await unwrap(scope.resolve(DeleteTaskUseCase).execute(id));
        },
        schedulePublish: async (scope: Scope, { id, inMs }: { id: string; inMs: number }) => {
            const schedule = scope.resolve(SchedulePublishEntryUseCase).execute({
                id: `${id}#0001`,
                model: { modelId: "article" },
                tenant: scope.tenant.id,
                scheduleFor: new Date(Date.now() + inMs)
            });
            return (await unwrap(schedule)).scheduledAction.id;
        },
        cancelPublish: async (scope: Scope, { id }: { id: string }) => {
            const namespace = "Cms/Entry/article";
            const cancel = scope.resolve(CancelScheduledActionUseCase);
            await unwrap(cancel.execute({ id, namespace, tenant: scope.tenant.id }));
        },
        unpublish: async (scope: Scope, { id }: { id: string }) => {
            const article = await getModel(scope, "article");
            await unwrap(scope.resolve(UnpublishEntryUseCase).execute(article, `${id}#0001`));
        },
        beginCatchUp: async (root: Scope, { id, source, target }: Record<string, string>) => {
            const move = { tenantId: id, copyId: COPY_ID, source, target };
            await unwrap(root.resolve(TenantCatchUpRounds).begin(move));
        },
        /* One call: at most one round. */
        runRound: async (root: Scope, { id }: { id: string }) => {
            const storage = root.resolve(TenancyStorageOperations);
            const [tenant] = await storage.getTenantsByIds([id]);
            const rounds = root.resolve(TenantCatchUpRounds);
            return unwrap(rounds.run({ tenant, copyId: COPY_ID }));
        },
        getProgress: async (root: Scope, { id }: { id: string }) => {
            const progress = await unwrap(root.resolve(CatchUpProgressRepository).get(id));
            return progress?.toData() ?? null;
        },
        /* As if everything that was saved about the move had happened this much earlier. */
        passTime: async (root: Scope, { id, seconds }: { id: string; seconds: number }) => {
            const ms = seconds * 1000;
            const store = root.resolve(GlobalKeyValueStore);
            const repository = root.resolve(CatchUpProgressRepository);
            const progress = (await unwrap(repository.get(id)))!.toData();
            const { round, lastRound } = progress;
            const earlier = CatchUpProgress.fromStored({
                ...progress,
                switchedOn: shift(progress.switchedOn, ms),
                round: round && { ...round, startedOn: shift(round.startedOn, ms)! },
                lastRound: lastRound && {
                    startedOn: shift(lastRound.startedOn, ms)!,
                    finishedOn: shift(lastRound.finishedOn, ms)!
                }
            });
            await unwrap(repository.save(earlier));
            const collection = CatchUpKeys.waits(COPY_ID);
            const { items } = await unwrap(store.list<CatchUpWaitData>({ collection }));
            for (const { key, value } of items) {
                const since = shift(value.since, ms);
                await unwrap(store.set(key, { since }, { collection }));
            }
        }
    };

    return { hooks, extension, actions };
};

export type MovedWorkProbe = ReturnType<typeof createMovedWorkProbe>;
