import { CleanupTaskSubtreeUseCase } from "@webiny/background-tasks/api/features/CleanupTaskSubtree/index.js";
import { abortedTasks } from "./FakeTaskService.js";

export interface CleanupCall {
    taskId: string;
    abortsSoFar: number;
}

export class RecordingCleanupTaskSubtree implements CleanupTaskSubtreeUseCase.Interface {
    public readonly calls: CleanupCall[] = [];
    public readonly failFor = new Set<string>();

    public async execute(taskId: string): Promise<void> {
        this.calls.push({ taskId, abortsSoFar: abortedTasks.length });
        if (this.failFor.has(taskId)) {
            throw new Error("The task store is down.");
        }
    }

    public reset(): void {
        this.calls.length = 0;
        this.failFor.clear();
    }
}

export const recordingCleanup = new RecordingCleanupTaskSubtree();
