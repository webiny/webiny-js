import { Result } from "@webiny/feature/api";
import { DeleteTaskUseCase } from "@webiny/background-tasks/api/features/DeleteTask/index.js";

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
