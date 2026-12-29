import { createRegisterExtensionPlugin } from "@webiny/handler";
import { TaskService } from "@webiny/background-tasks/api/domain/TaskService.js";

type Handler = (event: any, context?: any) => Promise<any>;

interface TaskEvent {
    webinyTaskId: string;
    webinyTaskDefinitionId: string;
    /* Root by default. */
    tenant?: string;
}

interface TaskResult {
    status: string;
    /* How many seconds Step Functions waits before the next run. */
    wait?: number;
}

interface RunTaskParams {
    /* Ends the runs once it's true. */
    until?: () => Promise<boolean>;
    /* In place of the time that passes between two runs when the task asks for it. */
    onWait?: (seconds: number) => Promise<unknown> | unknown;
}

/* More runs than any move in these tests needs. */
const MAX_RUNS = 500;

/*
 * In place of Step Functions: keeps the tasks that are started, and runs them only when a test says so.
 * Every run is a Lambda invocation of its own that is almost out of time, so it does the least it can.
 */
export class LambdaTasks {
    private readonly started: TaskEvent[] = [];

    /* Register it last: it replaces the API's own transport. */
    public createExtension() {
        const { started } = this;
        class RecordingTaskService implements TaskService.Interface {
            async send({ id, definitionId }: TaskService.SendTaskParams) {
                started.push({ webinyTaskId: id, webinyTaskDefinitionId: definitionId });
                return { started: true };
            }

            async fetch() {
                return null;
            }
        }
        return createRegisterExtensionPlugin(({ container }) => {
            container.register(
                TaskService.createImplementation({
                    implementation: RecordingTaskService,
                    dependencies: []
                })
            );
        });
    }

    /* The last task that was started, once. */
    public takeLast(): TaskEvent {
        const event = this.started.pop();
        if (!event) {
            throw new Error("No task was started.");
        }
        return event;
    }

    /* One Lambda run. Answers with what Step Functions decides by. */
    public async runOnce(handler: Handler, event: TaskEvent): Promise<string> {
        return (await this.invoke(handler, event)).status;
    }

    /* Until the task ends, or `until`. Answers with the last status and the number of runs. */
    public async run(handler: Handler, event: TaskEvent, params: RunTaskParams = {}) {
        const { until = async () => false, onWait } = params;
        for (let runs = 1; runs <= MAX_RUNS; runs++) {
            const { status, wait } = await this.invoke(handler, event);
            if (status !== "continue" || (await until())) {
                return { status, runs };
            }
            if (wait) {
                await onWait?.(wait);
            }
        }
        throw new Error("The task doesn't end.");
    }

    private async invoke(handler: Handler, event: TaskEvent): Promise<TaskResult> {
        const payload = {
            tenant: "root",
            ...event,
            delay: 0,
            endpoint: "manage",
            executionName: "execution",
            stateMachineId: "state-machine"
        };
        const context = { getRemainingTimeInMillis: () => 0, awsRequestId: "run" };
        return handler({ name: "background-task", payload }, context);
    }
}
