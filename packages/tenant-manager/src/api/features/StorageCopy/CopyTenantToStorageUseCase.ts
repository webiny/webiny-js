import { Result } from "@webiny/feature/api";
import { GetTenantByIdUseCase as GetCoreTenantUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { StorageCopyBeingSwitchedError } from "~/api/domain/errors.js";
import { StorageCopyNotStartedError } from "~/api/domain/errors.js";
import { StorageCopyRunningError } from "~/api/domain/errors.js";
import { TenantNotMovableError } from "~/api/domain/errors.js";
import { StorageCopy } from "~/api/domain/StorageCopy.js";
import { TenantMoveSource } from "~/api/domain/TenantMoveSource.js";
import { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { COPY_TENANT_TASK } from "./abstractions.js";
import type { CopyTenantTaskInput } from "./abstractions.js";
import { CopyTenantToStorageUseCase as Abstraction } from "./abstractions.js";
import { MoveTargetChecker } from "./abstractions.js";
import { StorageCopiesRepository } from "./abstractions.js";

class CopyTenantToStorageUseCaseImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantAccess: TenantAccess.Interface,
        private readonly getTenantEntry: GetTenantByIdUseCase.Interface,
        private readonly getCoreTenant: GetCoreTenantUseCase.Interface,
        private readonly storages: TenantStorages.Interface,
        private readonly targetChecker: MoveTargetChecker.Interface,
        private readonly copies: StorageCopiesRepository.Interface,
        private readonly taskService: TaskService.Interface
    ) {}

    public async execute({ tenantId, storage }: Abstraction.Input): Abstraction.Return {
        const access = await this.tenantAccess.canMoveTenants();
        if (access.isFail()) {
            return Result.fail(access.error);
        }
        const entry = await this.getTenantEntry.execute(tenantId);
        if (entry.isFail()) {
            return Result.fail(entry.error);
        }
        const { id } = entry.value;
        if (entry.value.isRoot()) {
            return Result.fail(TenantNotMovableError.root(id));
        }
        if (!entry.value.isMovable()) {
            return Result.fail(TenantNotMovableError.notInstalled(id));
        }
        const tenant = await this.getCoreTenant.execute(id);
        if (tenant.isFail()) {
            return Result.fail(TenantNotMovableError.notInstalled(id));
        }
        const source = this.storages.forTenant(tenant.value).toString();
        const declaredSource = this.storages.get(source);
        if (!declaredSource) {
            return Result.fail(TenantNotMovableError.storageNotConfigured(id, source));
        }
        if (!TenantMoveSource.from(declaredSource).isAccepted()) {
            return Result.fail(TenantNotMovableError.storageNotSupported(id, source));
        }
        const target = await this.targetChecker.check(tenant.value, storage);
        if (target.isFail()) {
            return Result.fail(target.error);
        }

        const started = await this.start(
            StorageCopy.start({ tenantId: id, source, target: storage })
        );
        return started.map(copy => copy.toRecord());
    }

    private async start(copy: StorageCopy): Promise<Result<StorageCopy, Abstraction.Error>> {
        const { tenantId } = copy;
        const latest = await this.copies.getLatest(tenantId);
        if (latest.isFail()) {
            return Result.fail(latest.error);
        }
        const now = new Date();
        if (latest.value?.isRunning(now)) {
            return Result.fail(new StorageCopyRunningError(tenantId));
        }
        if (latest.value?.isBeingSwitched(now)) {
            return Result.fail(new StorageCopyBeingSwitchedError(tenantId));
        }

        const started = await this.copies.start(copy, latest.value);
        if (started.isFail()) {
            return Result.fail(started.error);
        }
        if (!started.value) {
            return Result.fail(new StorageCopyRunningError(tenantId));
        }

        // The request is in root's scope, so the task is root's.
        const triggered = await this.taskService.trigger<CopyTenantTaskInput>({
            definition: COPY_TENANT_TASK,
            input: { copy: copy.toRecord() }
        });
        if (triggered.isFail()) {
            const error = new StorageCopyNotStartedError(triggered.error);
            await this.copies.finish(copy.fail(error));
            return Result.fail(error);
        }
        return Result.ok(copy);
    }
}

export const CopyTenantToStorageUseCase = Abstraction.createImplementation({
    implementation: CopyTenantToStorageUseCaseImpl,
    dependencies: [
        TenantAccess,
        GetTenantByIdUseCase,
        GetCoreTenantUseCase,
        TenantStorages,
        MoveTargetChecker,
        StorageCopiesRepository,
        TaskService
    ]
});
