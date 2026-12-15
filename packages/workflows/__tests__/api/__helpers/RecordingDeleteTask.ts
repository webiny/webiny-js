import { Result } from "@webiny/feature/api";
import { DeleteTaskUseCase } from "@webiny/background-tasks/api/features/DeleteTask/index.js";

/**
 * Stands in for the background-tasks delete use case, which the test containers do not register:
 * records every task id it is asked to delete, and with `mode: "throw"` rejects, which the real
 * use case never does. Reset it with `reset()` in `beforeEach`.
 */
export class RecordingDeleteTask implements DeleteTaskUseCase.Interface {
    public readonly deletedIds: string[] = [];
    public mode: "ok" | "throw" = "ok";

    public async execute(id: string) {
        this.deletedIds.push(id);
        if (this.mode === "throw") {
            throw new Error("The task store is down.");
        }
        return Result.ok();
    }

    public reset(): void {
        this.deletedIds.length = 0;
        this.mode = "ok";
    }
}

export const recordingDeleteTask = new RecordingDeleteTask();
