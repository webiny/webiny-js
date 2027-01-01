import { Logger } from "@webiny/api-core/features/logger/index.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { WebsocketsSendToTenantUseCase } from "@webiny/api-core/features/websockets/index.js";
import type { TenantMove } from "~/api/domain/TenantMove.js";
import { TenantMoveChange } from "~/api/domain/TenantMoveChange.js";
import { DATA_SYNC_CHANGED_ACTION } from "~/shared/liveUpdateActions.js";
import { TENANT_MOVE_CHANGED_ACTION } from "~/shared/liveUpdateActions.js";
import { TENANT_MOVE_PROGRESSED_ACTION } from "~/shared/liveUpdateActions.js";
import { TENANT_MOVE_STARTED_ACTION } from "~/shared/liveUpdateActions.js";
import { TenantMoveMessages as Abstraction } from "./abstractions.js";

const PROGRESS_AT_MOST_EVERY_MS = 2000;
const WAIT_AT_MOST_MS = 5000;

class TenantMoveMessagesImpl implements Abstraction.Interface {
    private readonly sending = new Set<Promise<void>>();
    private toldRootAt = 0;
    private isTellingRoot = false;

    public constructor(
        private readonly sendToTenant: WebsocketsSendToTenantUseCase.Interface,
        private readonly getTenantById: GetTenantByIdUseCase.Interface,
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public moveChanged(before: TenantMove | null, after: TenantMove): void {
        const now = new Date();
        const change = TenantMoveChange.between(before, after, now);
        if (change.isStart()) {
            this.tellRoot(TENANT_MOVE_STARTED_ACTION, now);
        } else if (!change.isOnlyProgress()) {
            this.tellRoot(TENANT_MOVE_CHANGED_ACTION, now);
        } else if (this.canTellProgress(now)) {
            this.tellRoot(TENANT_MOVE_PROGRESSED_ACTION, now);
        }
        if (change.isOfDataSync()) {
            this.tellTenant(after.tenantId);
        }
    }

    public async waitUntilSent(): Promise<void> {
        if (!this.sending.size) {
            return;
        }
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeout = new Promise<void>(resolve => {
            timer = setTimeout(resolve, WAIT_AT_MOST_MS);
        });
        await Promise.race([Promise.all(this.sending), timeout]);
        clearTimeout(timer);
    }

    private canTellProgress(now: Date): boolean {
        const passedMs = now.getTime() - this.toldRootAt;
        return !this.isTellingRoot && passedMs >= PROGRESS_AT_MOST_EVERY_MS;
    }

    /* A move runs in root's scope, and so does every request about one. */
    private tellRoot(action: string, now: Date): void {
        this.toldRootAt = now.getTime();
        this.isTellingRoot = true;
        this.send({ action, tenant: "root" }, async () => {
            try {
                const sent = await this.sendToTenant.execute({ action });
                if (sent.isFail()) {
                    throw sent.error;
                }
            } finally {
                this.isTellingRoot = false;
            }
        });
    }

    private tellTenant(tenantId: string): void {
        const action = DATA_SYNC_CHANGED_ACTION;
        this.send({ action, tenant: tenantId }, async () => {
            const tenant = await this.getTenantById.execute(tenantId);
            if (tenant.isFail()) {
                throw tenant.error;
            }
            const sent = await this.tenantScopes.withTenant(
                tenant.value,
                scope => scope.resolve(WebsocketsSendToTenantUseCase).execute({ action }),
                { allowDisabled: true }
            );
            if (sent.isFail()) {
                throw sent.error;
            }
        });
    }

    /* Goes on in the background. */
    private send(message: { action: string; tenant: string }, work: () => Promise<void>): void {
        const sending = work()
            .catch(error => {
                // The pages find out by themselves, only later.
                this.logger.warn(
                    { ...message, error },
                    "Could not tell the open pages that the move of a tenant got further."
                );
            })
            .finally(() => this.sending.delete(sending));
        this.sending.add(sending);
    }
}

export const TenantMoveMessages = Abstraction.createImplementation({
    implementation: TenantMoveMessagesImpl,
    dependencies: [WebsocketsSendToTenantUseCase, GetTenantByIdUseCase, TenantScopes, Logger]
});
