import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useRawHandler } from "~tests/helpers/useRawHandler";
import type { ITask } from "~/api/types";
import { TaskDataStatus } from "~/api/types";
import { createMockIdentity } from "~tests/mocks/identity";
import { TaskDefinitionNotFoundError } from "~/api/domain/errors.js";
import { TaskNotFoundError } from "~/api/domain/errors.js";
import { createTaskDefinition } from "../helpers/createTaskDefinition.js";
import { CreateTaskUseCase } from "~/api/features/CreateTask/index.js";
import { DeleteTaskUseCase } from "~/api/features/DeleteTask/index.js";
import { GetTaskUseCase } from "~/api/features/GetTask/index.js";
import { ListTasksUseCase } from "~/api/features/ListTasks/index.js";
import { UpdateTaskUseCase } from "~/api/features/UpdateTask/index.js";

describe("tasks - store crud", () => {
    const handler = useRawHandler({
        plugins: [
            createTaskDefinition({
                id: "testDefinition",
                title: "Test definition",
                run: ({ controller }) => {
                    return controller.response.done("successfully ran the task");
                }
            })
        ]
    });

    it("should fail when getting task which does not exist", async () => {
        const context = await handler.handle();

        const result = await context.container.resolve(GetTaskUseCase).execute("non-existing-id");

        expect(result.error).toBeInstanceOf(TaskNotFoundError);
    });

    it("should return empty item array when listing tasks and no tasks are present", async () => {
        const context = await handler.handle();

        const result = (await context.container.resolve(ListTasksUseCase).execute()).value;

        expect(result).toEqual({
            items: [],
            meta: {
                cursor: null,
                hasMoreItems: false,
                totalCount: 0
            }
        });
    });

    it("should fail on creating a task which does not have a definition", async () => {
        const context = await handler.handle();

        const result = await context.container.resolve(CreateTaskUseCase).execute({
            name: "My Custom Task",
            definitionId: "non-existing-definition",
            input: {
                someValue: true,
                someOtherValue: 123
            }
        });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(TaskDefinitionNotFoundError);
    });

    it("should fail on updating a task which does not exist", async () => {
        const context = await handler.handle();

        const result = await context.container
            .resolve(UpdateTaskUseCase)
            .execute("non-existing-id", {});

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(TaskNotFoundError);
    });

    it("should create, update and delete a task", async () => {
        const context = await handler.handle();

        const task = (
            await context.container.resolve(CreateTaskUseCase).execute({
                name: "My Custom Task",
                definitionId: "testDefinition",
                input: {
                    someValue: true,
                    someOtherValue: 123
                }
            })
        ).value;
        const expectedCreatedTask: ITask = {
            id: expect.any(String),
            createdOn: expect.stringMatching(/^20/),
            savedOn: expect.stringMatching(/^20/),
            name: "My Custom Task",
            definitionId: "testDefinition",
            input: {
                someValue: true,
                someOtherValue: 123
            },
            iterations: 0,
            createdBy: createMockIdentity(),
            startedOn: undefined,
            finishedOn: undefined,
            eventResponse: undefined,
            executionName: "",
            taskStatus: TaskDataStatus.PENDING
        };
        expect(task).toEqual(expectedCreatedTask);

        const getTaskAfterCreate = (
            await context.container.resolve(GetTaskUseCase).execute(task.id)
        ).value;
        expect(getTaskAfterCreate).toEqual(expectedCreatedTask);

        const listTasksAfterCreate = (await context.container.resolve(ListTasksUseCase).execute())
            .value;
        expect(listTasksAfterCreate).toEqual({
            items: [expectedCreatedTask],
            meta: {
                cursor: null,
                hasMoreItems: false,
                totalCount: 1
            }
        });

        const updatedTask = (
            await context.container.resolve(UpdateTaskUseCase).execute(task.id, {
                output: {
                    myCustomOutput: "yes!"
                },
                input: {
                    ...task.input,
                    someValue: false,
                    addedNewValue: "yes!"
                }
            })
        ).value;
        const expectedUpdatedTask: ITask = {
            id: expect.any(String),
            createdOn: expect.stringMatching(/^20/),
            savedOn: expect.stringMatching(/^20/),
            name: "My Custom Task",
            definitionId: "testDefinition",
            input: {
                someValue: false,
                someOtherValue: 123,
                addedNewValue: "yes!"
            },
            iterations: 0,
            createdBy: createMockIdentity(),
            startedOn: undefined,
            finishedOn: undefined,
            eventResponse: undefined,
            executionName: "",
            taskStatus: TaskDataStatus.PENDING,
            output: {
                myCustomOutput: "yes!"
            },
            parentId: undefined
        };
        expect(updatedTask).toEqual(expectedUpdatedTask);

        const getTaskAfterUpdate = (
            await context.container.resolve(GetTaskUseCase).execute(task.id)
        ).value;
        expect(getTaskAfterUpdate).toEqual(expectedUpdatedTask);

        const listTasksAfterUpdate = (await context.container.resolve(ListTasksUseCase).execute())
            .value;
        expect(listTasksAfterUpdate).toEqual({
            items: [expectedUpdatedTask],
            meta: {
                cursor: null,
                hasMoreItems: false,
                totalCount: 1
            }
        });

        const deletedTask = (
            await context.container.resolve(DeleteTaskUseCase).execute(task.id)
        ).isOk();
        expect(deletedTask).toBe(true);

        const getTaskAfterDelete = await context.container.resolve(GetTaskUseCase).execute(task.id);
        expect(getTaskAfterDelete.error).toBeInstanceOf(TaskNotFoundError);

        const listTasksAfterDelete = (await context.container.resolve(ListTasksUseCase).execute())
            .value;
        expect(listTasksAfterDelete).toEqual({
            items: [],
            meta: {
                cursor: null,
                hasMoreItems: false,
                totalCount: 0
            }
        });
    });
});
