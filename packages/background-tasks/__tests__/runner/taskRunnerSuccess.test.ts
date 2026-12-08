import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { TaskRunner } from "~/api/runner";
import { createMockEvent } from "~tests/mocks";
import { createMockIdentity } from "~tests/mocks";
import { ResponseContinueResult } from "~/api/response";
import { ResponseDoneResult } from "~/api/response";
import { TaskDataStatus } from "~/api/types";
import { createLiveContextFactory } from "~tests/live";
import { testDefinitionPlugin } from "~tests/runner/taskDefinition";
import { TASK_ID } from "~tests/runner/taskDefinition";
import { TaskEventValidation } from "~/api/runner/TaskEventValidation";
import { timerFactory } from "@webiny/utils/features/Timer/factory.js";
import { CreateTaskUseCase } from "~/api/features/CreateTask/index.js";
import { GetTaskUseCase } from "~/api/features/GetTask/index.js";
import { TaskLogsRepository } from "~/api/domain/task/abstractions.js";

describe("task runner trigger and end successfully", () => {
    const contextFactory = createLiveContextFactory({
        plugins: [testDefinitionPlugin]
    });

    it("should trigger a task run and end it successfully", async () => {
        const context = await contextFactory();

        const runner = new TaskRunner(context, timerFactory(), new TaskEventValidation());

        const task = (
            await context.container.resolve(CreateTaskUseCase).execute({
                definitionId: TASK_ID,
                input: {},
                name: "My task name"
            })
        ).value;

        const result = await runner.run(
            createMockEvent({
                webinyTaskId: task.id,
                webinyTaskDefinitionId: TASK_ID
            })
        );

        expect(result).toBeInstanceOf(ResponseDoneResult);
        expect(result).toEqual({
            status: "done",
            webinyTaskId: task.id,
            webinyTaskDefinitionId: TASK_ID,
            tenant: "root",
            message: "Task is done!",
            output: {
                myCustomOutput: "yes!"
            }
        });

        const doneTask = (await context.container.resolve(GetTaskUseCase).execute(task.id)).value;
        expect(doneTask?.taskStatus).toBe(TaskDataStatus.SUCCESS);
        expect(doneTask?.output).toEqual({
            myCustomOutput: "yes!"
        });

        const { items, meta } = (
            await context.container.resolve(TaskLogsRepository).list({
                where: {
                    task: task.id
                }
            })
        ).value;
        expect(items).toMatchObject([
            {
                items: [
                    {
                        message: "Task is done!",
                        createdOn: expect.toBeDateString(),
                        type: "info"
                    }
                ]
            }
        ]);
        expect(items).toHaveLength(1);
        expect(items[0].items).toHaveLength(1);
        expect(meta.totalCount).toBe(1);
    });

    it("keeps every log line a run adds, not only the last one saved", async () => {
        const context = await contextFactory();
        const runner = new TaskRunner(context, timerFactory(), new TaskEventValidation());
        const task = (
            await context.container.resolve(CreateTaskUseCase).execute({
                definitionId: TASK_ID,
                input: { logLines: ["First line", "Second line"] },
                name: "Logging task"
            })
        ).value;

        await runner.run(
            createMockEvent({ webinyTaskId: task.id, webinyTaskDefinitionId: TASK_ID })
        );

        const { items } = (
            await context.container.resolve(TaskLogsRepository).list({
                where: { task: task.id }
            })
        ).value;
        expect(items).toHaveLength(1);
        expect(items[0].items.map(item => item.message)).toEqual([
            "First line",
            "Second line",
            "Task is done!"
        ]);
    });

    it("should trigger a task run and end it successfully in two iterations", async () => {
        const context = await contextFactory();

        const firstRunner = new TaskRunner(
            context,
            timerFactory({
                getRemainingTimeInMillis: () => 1000
            }),
            new TaskEventValidation()
        );

        const task = (
            await context.container.resolve(CreateTaskUseCase).execute({
                definitionId: TASK_ID,
                input: {
                    aTaskInput: "yes"
                },
                name: "My task name"
            })
        ).value;

        const result = await firstRunner.run(
            createMockEvent({
                webinyTaskId: task.id,
                webinyTaskDefinitionId: TASK_ID
            })
        );

        expect(result).toBeInstanceOf(ResponseContinueResult);
        expect(result).toEqual({
            status: "continue",
            webinyTaskId: task.id,
            webinyTaskDefinitionId: TASK_ID,
            tenant: "root",
            delay: -1,
            wait: undefined,
            message: undefined,
            input: {
                aTaskInput: "yes",
                continuing: true
            }
        });
        /**
         * Make sure that the data in the DB is correct.
         */
        const firstRunTask = (await context.container.resolve(GetTaskUseCase).execute(task.id))
            .value;
        expect(firstRunTask).toEqual({
            taskStatus: TaskDataStatus.RUNNING,
            input: {
                aTaskInput: "yes",
                continuing: true
            },
            iterations: 1,
            name: "My task name",
            output: undefined,
            parentId: undefined,
            savedOn: expect.toBeDateString(),
            startedOn: expect.toBeDateString(),
            createdBy: createMockIdentity(),
            createdOn: expect.toBeDateString(),
            definitionId: "taskRunnerTask",
            eventResponse: undefined,
            executionName: "executionNameMock",
            finishedOn: undefined,
            id: task.id
        });

        /**
         * Second iteration of the task execution.
         */

        const secondRunner = new TaskRunner(context, timerFactory(), new TaskEventValidation());
        const doneResult = await secondRunner.run(createMockEvent(result));

        expect(doneResult).toBeInstanceOf(ResponseDoneResult);
        expect(doneResult).toEqual({
            status: "done",
            webinyTaskId: task.id,
            webinyTaskDefinitionId: TASK_ID,
            tenant: "root",
            message: "Task is done!",
            output: {
                myCustomOutput: "yes!"
            }
        });

        const secondRunTask = (await context.container.resolve(GetTaskUseCase).execute(task.id))
            .value;
        expect(secondRunTask).toEqual({
            taskStatus: TaskDataStatus.SUCCESS,
            input: {
                aTaskInput: "yes",
                continuing: true
            },
            iterations: 2,
            name: "My task name",
            output: {
                myCustomOutput: "yes!"
            },
            parentId: undefined,
            savedOn: expect.toBeDateString(),
            startedOn: expect.toBeDateString(),
            createdBy: createMockIdentity(),
            createdOn: expect.toBeDateString(),
            definitionId: "taskRunnerTask",
            eventResponse: undefined,
            executionName: "executionNameMock",
            finishedOn: expect.toBeDateString(),
            id: task.id
        });
    });
});
