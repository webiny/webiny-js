import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { CatchUpProgressRepository } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { ScheduledActionNotFoundError } from "~/domain/errors.js";
import { ScheduledAction } from "~/domain/ScheduledAction.js";
import { GetScheduledActionUseCase } from "~/features/GetScheduledAction/abstractions.js";
import { MovedActionGate as Abstraction } from "./abstractions.js";

class MovedActionGateImpl implements Abstraction.Interface {
    public constructor(
        private readonly repository: CatchUpProgressRepository.Interface,
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly logger: Logger.Interface,
        private readonly storages?: TenantStorages.Interface,
        private readonly scope?: TenantScope.Interface
    ) {}

    public async mustWait(action: Abstraction.Action): Promise<boolean> {
        const { scope, storages } = this;
        // With one storage, no tenant can be moved.
        if (!scope || !storages || !storages.canMoveTenants()) {
            return false;
        }
        try {
            return await this.isAwaited(scope, action);
        } catch (error) {
            this.logger.error(
                { error, action: action.id, tenant: scope.tenant.id },
                "Could not find out whether a scheduled action of a moved tenant has to wait. It waits."
            );
            return true;
        }
    }

    private async isAwaited(
        scope: TenantScope.Interface,
        action: Abstraction.Action
    ): Promise<boolean> {
        const found = await this.repository.get(scope.tenant.id);
        if (found.isFail()) {
            throw found.error;
        }
        const progress = found.value;
        if (!progress?.isCatchingUpOn(scope.storage)) {
            return false;
        }
        if (!progress.hasFinishedRound()) {
            return true;
        }
        // Something that started before the switch can still change it on the old storage. A later round
        // brings that. The time it fired says nothing: a server's timers go by what the new storage has.
        const here = await this.findAction(scope, scope.storage, action);
        const onSource = await this.findAction(scope, progress.source, action);
        if (!here) {
            return onSource !== null;
        }
        if (onSource) {
            return here.isOlderThan(onSource);
        }
        // Canceled there, or it has run there, unless it's from here.
        return !progress.isCreatedAfterSwitch(here.savedOn);
    }

    /* `null` when the storage doesn't have the action. */
    private findAction(
        { tenant }: TenantScope.Interface,
        storage: string,
        action: Abstraction.Action
    ): Promise<ScheduledAction | null> {
        return this.tenantScopes.withTenant(
            tenant,
            scope => {
                // Reading it needs a permission, and nobody is signed in.
                return scope.resolve(IdentityContext).withoutAuthorization(async () => {
                    const found = await scope.resolve(GetScheduledActionUseCase).execute(action);
                    if (found.isOk()) {
                        return ScheduledAction.fromStored(found.value);
                    }
                    if (found.error instanceof ScheduledActionNotFoundError) {
                        return null;
                    }
                    throw found.error;
                });
            },
            { storage }
        );
    }
}

export const MovedActionGate = Abstraction.createImplementation({
    implementation: MovedActionGateImpl,
    dependencies: [
        CatchUpProgressRepository,
        TenantScopes,
        Logger,
        [TenantStorages, { optional: true }],
        [TenantScope, { optional: true }]
    ]
});
