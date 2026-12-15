import { Result } from "@webiny/feature/api";
import { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";
import { NotificationRecipientService } from "~/api/features/notifications/NotificationRecipientService/index.js";

export const POOL_FAILURE_SECRET = "SECRET-POOL-4711";

export class StubNotificationRecipients implements NotificationRecipientService.Interface {
    public pool: NotificationRecipientService.PoolRecipient[] = [];
    public mode: "ok" | "fail" | "throw" = "ok";
    public readonly poolCalls: NotificationRecipientService.PoolParams[] = [];

    public async listPool(
        params: NotificationRecipientService.PoolParams
    ): NotificationRecipientService.PoolReturn {
        this.poolCalls.push(structuredClone(params));
        if (this.mode === "throw") {
            throw new Error("The recipient service crashed.");
        }
        if (this.mode === "fail") {
            return Result.fail(
                new WorkflowPersistenceError(new Error(`Lookup failed ${POOL_FAILURE_SECRET}.`))
            );
        }
        return Result.ok(this.pool.map(item => ({ ...item, teamIds: [...item.teamIds] })));
    }

    public async listUsers(): NotificationRecipientService.UsersReturn {
        throw new Error("Not used by the handlers.");
    }
}
