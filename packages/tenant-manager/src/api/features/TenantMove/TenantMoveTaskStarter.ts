import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { TenantMoveNotStartedError } from "~/api/domain/errors.js";
import type { TenantMove } from "~/api/domain/TenantMove.js";
import { MOVE_TENANT_TASK } from "./abstractions.js";
import type { MoveTenantTaskInput } from "./abstractions.js";
import { TenantMoveMessages } from "./abstractions.js";
import { TenantMovesRepository } from "./abstractions.js";
import { TenantMoveTaskStarter as Abstraction } from "./abstractions.js";
import { OngoingMove } from "./OngoingMove.js";

class TenantMoveTaskStarterImpl implements Abstraction.Interface {
    public constructor(
        private readonly taskService: TaskService.Interface,
        private readonly moves: TenantMovesRepository.Interface,
        private readonly messages: TenantMoveMessages.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async start(move: TenantMove): Abstraction.Return {
        // The request is in root's scope, so the task is root's.
        const triggered = await this.taskService.trigger<MoveTenantTaskInput>({
            definition: MOVE_TENANT_TASK,
            input: { run: move.run }
        });
        if (triggered.isOk()) {
            return Result.ok();
        }
        const notStarted = new TenantMoveNotStartedError(triggered.error);
        try {
            await new OngoingMove(this.moves, this.messages, move).end("failed", move => {
                return move.fail(notStarted, new Date());
            });
        } catch (error) {
            this.logger.error(
                { error, tenant: move.tenantId, move: move.id },
                "Could not save that the move of a tenant wasn't started."
            );
        }
        return Result.fail(notStarted);
    }
}

export const TenantMoveTaskStarter = Abstraction.createImplementation({
    implementation: TenantMoveTaskStarterImpl,
    dependencies: [TaskService, TenantMovesRepository, TenantMoveMessages, Logger]
});
