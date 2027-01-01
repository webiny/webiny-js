import { Result } from "@webiny/feature/api";
import { CatchUpWait } from "@webiny/api-core/domain/tenancy/CatchUpWait.js";
import type { CatchUpProgress } from "@webiny/api-core/domain/tenancy/CatchUpProgress.js";
import { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { CatchUpProgressRepository } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { GetTaskUseCase } from "~/api/features/GetTask/index.js";
import { TaskNotFoundError } from "~/api/domain/errors.js";
import type { ITask } from "~/api/types.js";
import { MovedTaskGate as Abstraction } from "./abstractions.js";

/* When it can't be told whether the task has to wait. */
const RETRY_SECONDS = 30;

class MovedTaskGateImpl implements Abstraction.Interface {
    public constructor(
        private readonly repository: CatchUpProgressRepository.Interface,
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly logger: Logger.Interface,
        private readonly storages?: TenantStorages.Interface,
        private readonly scope?: TenantScope.Interface
    ) {}

    public async getSecondsToWait(taskId: string): Promise<number | null> {
        const { scope, storages } = this;
        // With one storage, no tenant can be moved: this is asked before every run of every task.
        if (!scope || !storages || !storages.canMoveTenants()) {
            return null;
        }
        const progress = await this.repository.get(scope.tenant.id);
        if (progress.isFail()) {
            return this.retry(taskId, progress.error);
        }
        if (!progress.value?.isCatchingUpOn(scope.storage)) {
            return null;
        }
        const wait = await this.findWait(scope, progress.value, taskId);
        if (wait.isFail()) {
            return this.retry(taskId, wait.error);
        }
        if (!wait.value || progress.value.hasCarriedOver(wait.value.since)) {
            return null;
        }
        return wait.value.getSecondsToNextCheck(new Date());
    }

    /* `null` when the task was created on the new storage. */
    private async findWait(
        scope: TenantScope.Interface,
        progress: CatchUpProgress,
        taskId: string
    ): Promise<Result<CatchUpWait | null, Error>> {
        const workId = `task:${taskId}`;
        const known = await this.repository.getWait(progress, workId);
        if (known.isFail() || known.value) {
            return known;
        }
        const isNew = await this.isCreatedHere(scope, progress, taskId);
        if (isNew.isFail()) {
            return Result.fail(isNew.error);
        }
        if (isNew.value) {
            return Result.ok(null);
        }
        const wait = CatchUpWait.start(new Date());
        const saved = await this.repository.saveWait(progress, workId, wait);
        return saved.isFail() ? Result.fail(saved.error) : Result.ok(wait);
    }

    /* Also when no storage has it: the run then finds that out. */
    private async isCreatedHere(
        scope: TenantScope.Interface,
        progress: CatchUpProgress,
        taskId: string
    ): Promise<Result<boolean, Error>> {
        const old = await this.findTask(scope, progress.source, taskId);
        if (old.isFail() || old.value) {
            return old.map(() => false);
        }
        // Most tasks delete themselves when they finish. One that did so on the old storage can still be
        // unfinished here, and must not run again.
        const task = await this.findTask(scope, scope.storage, taskId);
        return task.map(task => !task || progress.isCreatedAfterSwitch(new Date(task.createdOn)));
    }

    private async findTask(
        { tenant }: TenantScope.Interface,
        storage: string,
        taskId: string
    ): Promise<Result<ITask | null, Error>> {
        try {
            const task = await this.tenantScopes.withTenant(
                tenant,
                scope => scope.resolve(GetTaskUseCase).execute(taskId),
                { storage }
            );
            if (task.isOk()) {
                return Result.ok(task.value);
            }
            const isAbsent = task.error instanceof TaskNotFoundError;
            return isAbsent ? Result.ok(null) : Result.fail(task.error);
        } catch (error) {
            // The storage is no longer configured, for example.
            return Result.fail(error as Error);
        }
    }

    private retry(taskId: string, error: Error): number {
        this.logger.error(
            { error, taskId, tenant: this.scope?.tenant.id },
            "Could not find out whether a task of a moved tenant has to wait. It waits."
        );
        return RETRY_SECONDS;
    }
}

export const MovedTaskGate = Abstraction.createImplementation({
    implementation: MovedTaskGateImpl,
    dependencies: [
        CatchUpProgressRepository,
        TenantScopes,
        Logger,
        [TenantStorages, { optional: true }],
        [TenantScope, { optional: true }]
    ]
});
