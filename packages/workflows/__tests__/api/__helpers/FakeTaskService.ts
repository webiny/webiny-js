import { BaseError } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { TaskAbortError } from "@webiny/background-tasks/api/domain/errors.js";
import { TaskNotFoundError } from "@webiny/background-tasks/api/domain/errors.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TaskDataStatus } from "@webiny/api-core/features/task/TaskService/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";

export interface TriggeredTask {
    id: string;
    definition: string;
    name: string | undefined;
    input: TaskService.TaskInput | undefined;
    identityId: string;
    identityType: string;
}

export interface AbortedTask {
    id: string;
    message: string | undefined;
}

export type FakeTaskFault = "none" | "fail" | "throw";
export type FakeAbortFault = FakeTaskFault | "ended" | "gone";

export interface FakeTaskFaults {
    trigger: FakeTaskFault;
    abort: FakeAbortFault;
    triggerMessage: string | null;
}

export const triggeredTasks: TriggeredTask[] = [];
export const abortedTasks: AbortedTask[] = [];
export const fakeTaskFaults: FakeTaskFaults = {
    trigger: "none",
    abort: "none",
    triggerMessage: null
};

interface FakeTaskErrorParams {
    message: string;
}

class FakeTaskError extends BaseError {
    public override readonly code = "FakeTask/Error";

    public constructor(params: FakeTaskErrorParams) {
        super(params);
    }
}

let nextTaskNumber = 1;

export const resetFakeTasks = (): void => {
    triggeredTasks.length = 0;
    abortedTasks.length = 0;
    fakeTaskFaults.trigger = "none";
    fakeTaskFaults.abort = "none";
    fakeTaskFaults.triggerMessage = null;
    nextTaskNumber = 1;
};

const NOW = "2026-10-09T10:00:00.000Z";

class FakeTaskServiceImpl implements TaskService.Interface {
    public constructor(private identityContext: IdentityContext.Interface) {}

    public async trigger(params: Parameters<TaskService.Interface["trigger"]>[0]) {
        const identity = this.identityContext.getIdentity();
        const triggerMessage = fakeTaskFaults.triggerMessage;
        if (fakeTaskFaults.trigger === "throw") {
            throw new Error(triggerMessage ?? "The task service is down");
        }
        if (fakeTaskFaults.trigger === "fail") {
            return Result.fail(
                new FakeTaskError({ message: triggerMessage ?? "The task could not be created" })
            );
        }
        const id = `task-${nextTaskNumber++}`;
        triggeredTasks.push({
            id,
            definition: params.definition,
            name: params.name,
            input: params.input,
            identityId: identity.id,
            identityType: identity.type
        });
        return Result.ok({
            id,
            name: params.name ?? "",
            definitionId: params.definition,
            executionName: "",
            input: params.input ?? {},
            iterations: 0,
            taskStatus: TaskDataStatus.PENDING,
            eventResponse: undefined,
            createdOn: NOW,
            savedOn: NOW,
            createdBy: { id: identity.id, displayName: identity.displayName, type: identity.type }
        }) as never;
    }

    public async abort(
        params: Parameters<TaskService.Interface["abort"]>[0]
    ): Promise<Result<never, BaseError>> {
        abortedTasks.push({ id: params.id, message: params.message });
        if (fakeTaskFaults.abort === "throw") {
            throw new Error("The task service is down");
        }
        if (fakeTaskFaults.abort === "ended") {
            return Result.fail(new TaskAbortError({ id: params.id, status: "success" }) as never);
        }
        if (fakeTaskFaults.abort === "gone") {
            return Result.fail(new TaskNotFoundError() as never);
        }
        if (fakeTaskFaults.abort === "fail") {
            return Result.fail(new FakeTaskError({ message: "The task could not be aborted" }));
        }
        return Result.ok({
            id: params.id,
            name: "",
            definitionId: "",
            executionName: "",
            input: {},
            iterations: 0,
            taskStatus: TaskDataStatus.ABORTED,
            eventResponse: undefined,
            createdOn: NOW,
            savedOn: NOW,
            createdBy: { id: "", displayName: "", type: "" }
        }) as never;
    }

    public async fetchServiceInfo() {
        return Result.ok({}) as never;
    }
}

export const FakeTaskService = TaskService.createImplementation({
    implementation: FakeTaskServiceImpl,
    dependencies: [IdentityContext]
});
