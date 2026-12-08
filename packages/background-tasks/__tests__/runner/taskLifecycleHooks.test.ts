import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { TaskRunner } from "~/api/runner";
import { createMockEvent } from "~tests/mocks";
import { createLiveContextFactory } from "~tests/live";
import { timerFactory } from "@webiny/utils/features/Timer/factory.js";
import { TaskEventValidation } from "~/api/runner/TaskEventValidation";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { Container } from "@webiny/di";
import { TaskDataStatus } from "~/api/types.js";
import { AbortTaskUseCase } from "~/api/features/AbortTask/abstractions.js";
import { CreateTaskUseCase } from "~/api/features/CreateTask/index.js";
import { TriggerTaskUseCase } from "~/api/features/TriggerTask/abstractions.js";

describe("task lifecycle hooks", () => {
    describe("onBeforeTrigger", () => {
        it("should call onBeforeTrigger when task is triggered", async () => {
            const onBeforeTrigger = vi.fn();

            class TestTaskHandler implements TaskHandler.Interface {
                onBeforeTrigger = onBeforeTrigger;

                async run({ controller }: TaskHandler.RunParams) {
                    return controller.response.done("Done", { result: true });
                }
            }

            const TestHandler = TaskHandler.createImplementation({
                implementation: TestTaskHandler,
                dependencies: []
            });

            class TestTask implements TaskDefinition.Interface {
                id = "testOnBeforeTrigger";
                title = "Test onBeforeTrigger";
                handler = TestHandler;
            }

            const TestTaskDefinition = TaskDefinition.createImplementation({
                implementation: TestTask,
                dependencies: []
            });

            const contextFactory = createLiveContextFactory({
                plugins: [
                    (container: Container) => {
                        container.register(TestTaskDefinition);
                    }
                ]
            });

            const context = await contextFactory();

            // Trigger should call onBeforeTrigger
            await context.container.resolve(TriggerTaskUseCase).execute({
                definition: "testOnBeforeTrigger",
                input: { test: "value" },
                name: "Test task"
            });

            expect(onBeforeTrigger).toHaveBeenCalledTimes(1);
            expect(onBeforeTrigger).toHaveBeenCalledWith({
                data: {
                    definitionId: "testOnBeforeTrigger",
                    name: "Test task",
                    input: { test: "value" },
                    parentId: undefined
                },
                definition: expect.objectContaining({ id: "testOnBeforeTrigger" })
            });
        });
    });

    describe("onDone", () => {
        it("should call onDone when task completes successfully", async () => {
            const onDone = vi.fn();

            class TestTaskHandler implements TaskHandler.Interface {
                onDone = onDone;

                async run({ controller }: TaskHandler.RunParams) {
                    return controller.response.done("Task completed", {
                        result: "success"
                    });
                }
            }

            const TestHandler = TaskHandler.createImplementation({
                implementation: TestTaskHandler,
                dependencies: []
            });

            class TestTask implements TaskDefinition.Interface {
                id = "testOnDone";
                title = "Test onDone";
                handler = TestHandler;
            }

            const TestTaskDefinition = TaskDefinition.createImplementation({
                implementation: TestTask,
                dependencies: []
            });

            const contextFactory = createLiveContextFactory({
                plugins: [
                    (container: Container) => {
                        container.register(TestTaskDefinition);
                    }
                ]
            });

            const context = await contextFactory();
            const runner = new TaskRunner(context, timerFactory(), new TaskEventValidation());

            const task = (
                await context.container.resolve(CreateTaskUseCase).execute({
                    definitionId: "testOnDone",
                    input: { test: "input" },
                    name: "Test task"
                })
            ).value;

            await runner.run(
                createMockEvent({
                    webinyTaskId: task.id,
                    webinyTaskDefinitionId: "testOnDone"
                })
            );

            expect(onDone).toHaveBeenCalledTimes(1);
            expect(onDone).toHaveBeenCalledWith({
                task: expect.objectContaining({
                    id: task.id,
                    definitionId: "testOnDone",
                    taskStatus: TaskDataStatus.SUCCESS,
                    input: { test: "input" },
                    output: expect.objectContaining({
                        result: "success"
                    })
                }),
                definition: expect.objectContaining({ id: "testOnDone" })
            });
        });
    });

    describe("onError", () => {
        it("should call onError when task fails", async () => {
            const onError = vi.fn();

            class TestTaskHandler implements TaskHandler.Interface {
                onError = onError;

                async run({ controller }: TaskHandler.RunParams) {
                    return controller.response.error({
                        message: "Something went wrong",
                        code: "TEST_ERROR"
                    });
                }
            }

            const TestHandler = TaskHandler.createImplementation({
                implementation: TestTaskHandler,
                dependencies: []
            });

            class TestTask implements TaskDefinition.Interface {
                id = "testOnError";
                title = "Test onError";
                handler = TestHandler;
            }

            const TestTaskDefinition = TaskDefinition.createImplementation({
                implementation: TestTask,
                dependencies: []
            });

            const contextFactory = createLiveContextFactory({
                plugins: [
                    (container: Container) => {
                        container.register(TestTaskDefinition);
                    }
                ]
            });

            const context = await contextFactory();
            const runner = new TaskRunner(context, timerFactory(), new TaskEventValidation());

            const task = (
                await context.container.resolve(CreateTaskUseCase).execute({
                    definitionId: "testOnError",
                    input: { test: "input" },
                    name: "Test task"
                })
            ).value;

            await runner.run(
                createMockEvent({
                    webinyTaskId: task.id,
                    webinyTaskDefinitionId: "testOnError"
                })
            );

            expect(onError).toHaveBeenCalledTimes(1);
            expect(onError).toHaveBeenCalledWith({
                task: expect.objectContaining({
                    id: task.id,
                    definitionId: "testOnError",
                    taskStatus: TaskDataStatus.FAILED,
                    input: { test: "input" }
                }),
                definition: expect.objectContaining({ id: "testOnError" })
            });
        });
    });

    describe("onAbort", () => {
        it("should call onAbort when task is aborted", async () => {
            const onAbort = vi.fn();

            class TestTaskHandler implements TaskHandler.Interface {
                onAbort = onAbort;

                async run({ controller }: TaskHandler.RunParams) {
                    return controller.response.done("Done");
                }
            }

            const TestHandler = TaskHandler.createImplementation({
                implementation: TestTaskHandler,
                dependencies: []
            });

            class TestTask implements TaskDefinition.Interface {
                id = "testOnAbort";
                title = "Test onAbort";
                handler = TestHandler;
            }

            const TestTaskDefinition = TaskDefinition.createImplementation({
                implementation: TestTask,
                dependencies: []
            });

            const contextFactory = createLiveContextFactory({
                plugins: [
                    (container: Container) => {
                        container.register(TestTaskDefinition);
                    }
                ]
            });

            const context = await contextFactory();

            const task = (
                await context.container.resolve(CreateTaskUseCase).execute({
                    definitionId: "testOnAbort",
                    input: { test: "input" },
                    name: "Test task"
                })
            ).value;

            // Abort the task
            await context.container.resolve(AbortTaskUseCase).execute({
                id: task.id,
                message: "Testing abort"
            });

            expect(onAbort).toHaveBeenCalledTimes(1);
            expect(onAbort).toHaveBeenCalledWith({
                task: expect.objectContaining({
                    id: task.id,
                    definitionId: "testOnAbort",
                    taskStatus: TaskDataStatus.ABORTED,
                    input: { test: "input" }
                }),
                definition: expect.objectContaining({ id: "testOnAbort" })
            });
        });
    });

    describe("onMaxIterations", () => {
        it("should call onMaxIterations when task reaches max iterations", async () => {
            const onMaxIterations = vi.fn();

            class TestTaskHandler implements TaskHandler.Interface {
                onMaxIterations = onMaxIterations;

                async run({ input, controller }: TaskHandler.RunParams) {
                    // Always continue to trigger max iterations
                    return controller.response.continue(input);
                }
            }

            const TestHandler = TaskHandler.createImplementation({
                implementation: TestTaskHandler,
                dependencies: []
            });

            class TestTask implements TaskDefinition.Interface {
                id = "testOnMaxIterations";
                title = "Test onMaxIterations";
                maxIterations = 2;
                handler = TestHandler;
            }

            const TestTaskDefinition = TaskDefinition.createImplementation({
                implementation: TestTask,
                dependencies: []
            });

            const contextFactory = createLiveContextFactory({
                plugins: [
                    (container: Container) => {
                        container.register(TestTaskDefinition);
                    }
                ]
            });

            const context = await contextFactory();
            const runner = new TaskRunner(context, timerFactory(), new TaskEventValidation());

            const task = (
                await context.container.resolve(CreateTaskUseCase).execute({
                    definitionId: "testOnMaxIterations",
                    input: { test: "input" },
                    name: "Test task"
                })
            ).value;

            // Run first iteration
            await runner.run(
                createMockEvent({
                    webinyTaskId: task.id,
                    webinyTaskDefinitionId: "testOnMaxIterations"
                })
            );

            // Run second iteration
            await runner.run(
                createMockEvent({
                    webinyTaskId: task.id,
                    webinyTaskDefinitionId: "testOnMaxIterations"
                })
            );

            // Third iteration should trigger onMaxIterations
            await runner.run(
                createMockEvent({
                    webinyTaskId: task.id,
                    webinyTaskDefinitionId: "testOnMaxIterations"
                })
            );

            expect(onMaxIterations).toHaveBeenCalledTimes(1);
            expect(onMaxIterations).toHaveBeenCalledWith({
                task: expect.objectContaining({
                    id: task.id,
                    definitionId: "testOnMaxIterations",
                    input: { test: "input" },
                    iterations: 2
                }),
                definition: expect.objectContaining({ id: "testOnMaxIterations" })
            });
        });
    });

    describe("multiple lifecycle hooks", () => {
        it("should call hooks in correct order for successful task", async () => {
            const calls: string[] = [];

            class TestTaskHandler implements TaskHandler.Interface {
                async onBeforeTrigger() {
                    calls.push("onBeforeTrigger");
                }

                async onDone() {
                    calls.push("onDone");
                }

                async run({ controller }: TaskHandler.RunParams) {
                    calls.push("run");
                    return controller.response.done("Done");
                }
            }

            const TestHandler = TaskHandler.createImplementation({
                implementation: TestTaskHandler,
                dependencies: []
            });

            class TestTask implements TaskDefinition.Interface {
                id = "testMultipleHooks";
                title = "Test Multiple Hooks";
                handler = TestHandler;
            }

            const TestTaskDefinition = TaskDefinition.createImplementation({
                implementation: TestTask,
                dependencies: []
            });

            const contextFactory = createLiveContextFactory({
                plugins: [
                    (container: Container) => {
                        container.register(TestTaskDefinition);
                    }
                ]
            });

            const context = await contextFactory();
            const runner = new TaskRunner(context, timerFactory(), new TaskEventValidation());

            const task = await context.container.resolve(TriggerTaskUseCase).execute({
                definition: "testMultipleHooks",
                input: {},
                name: "Test task"
            });

            await runner.run(
                createMockEvent({
                    webinyTaskId: task.value.id,
                    webinyTaskDefinitionId: "testMultipleHooks"
                })
            );

            expect(calls).toEqual(["onBeforeTrigger", "run", "onDone"]);
        });
    });
});
