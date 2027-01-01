import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { ADD_EXISTING_LOGINS_TASK } from "./abstractions.js";
import { ExistingLoginsTaskStarter as Abstraction } from "./abstractions.js";
import { LoginEmailsRepository } from "./abstractions.js";

class ExistingLoginsTaskStarterImpl implements Abstraction.Interface {
    public constructor(
        private readonly emails: LoginEmailsRepository.Interface,
        private readonly storages: TenantStorages.Interface,
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async ensureStarted(): Promise<void> {
        const progress = await this.emails.getIndexProgress();
        if (progress.isFail() || progress.value.getMissing(this.storages.list()).length === 0) {
            return;
        }
        const noted = await this.emails.noteIndexingStarted();
        if (noted.isFail() || !noted.value) {
            return;
        }

        try {
            // Root's, whichever tenant the person signs in to: the map is root's.
            const triggered = await this.tenantScopes.withRootTenant(scope => {
                return scope.resolve(TaskService).trigger({ definition: ADD_EXISTING_LOGINS_TASK });
            });
            if (triggered.isFail()) {
                throw triggered.error;
            }
        } catch (error) {
            // Nobody is kept from signing in: until it runs, each email is looked up by itself.
            this.logger.error(
                { error },
                "Could not start the task that adds the existing logins to root's map."
            );
        }
    }
}

export const ExistingLoginsTaskStarter = Abstraction.createImplementation({
    implementation: ExistingLoginsTaskStarterImpl,
    dependencies: [LoginEmailsRepository, TenantStorages, TenantScopes, Logger]
});
