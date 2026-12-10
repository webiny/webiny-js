import { Result } from "@webiny/feature/api";
import type { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";

export interface TriggeredTask {
    definition: string;
    input: unknown;
}

/**
 * Stands in for background tasks: keeps what was triggered so a test can run the task itself.
 * One instance serves every request of a test file, so a trigger in one request is visible in the
 * next.
 */
export class RecordingTaskService implements TaskService.Interface {
    readonly triggered: TriggeredTask[] = [];

    trigger: TaskService.Interface["trigger"] = async params => {
        this.triggered.push({ definition: params.definition, input: params.input });
        return Result.ok({ id: `task-${this.triggered.length}` } as never);
    };

    abort: TaskService.Interface["abort"] = async () => {
        return Result.ok({} as never);
    };

    fetchServiceInfo: TaskService.Interface["fetchServiceInfo"] = async () => {
        return Result.ok({} as never);
    };

    clear(): void {
        this.triggered.length = 0;
    }
}
