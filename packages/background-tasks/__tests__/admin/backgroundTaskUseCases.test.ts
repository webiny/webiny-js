import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetTaskFeature } from "~/admin/features/getTask/feature.js";
import { AbortTaskFeature } from "~/admin/features/abortTask/feature.js";
import { ListTasksFeature } from "~/admin/features/listTasks/feature.js";
import { UpdateBackgroundTaskSettingsFeature } from "~/admin/features/updateBackgroundTaskSettings/feature.js";
import { TaskNotFoundError } from "~/admin/domain/errors.js";

const createContainer = (respond: () => unknown) => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    return container;
};

const task = {
    id: "task-1",
    name: "Task 1",
    definitionId: "myTask",
    taskStatus: "running"
};

describe("background tasks use cases", () => {
    it("GetTask returns the task", async () => {
        const container = createContainer(() => ({
            backgroundTasks: { getTask: { data: task, error: null } }
        }));
        GetTaskFeature.register(container);
        const { useCase } = GetTaskFeature.resolve(container);

        const result = await useCase.execute("task-1");

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(task);
    });

    it("GetTask fails with TaskNotFoundError when the API returns no task", async () => {
        const container = createContainer(() => ({
            backgroundTasks: { getTask: { data: null, error: null } }
        }));
        GetTaskFeature.register(container);
        const { useCase } = GetTaskFeature.resolve(container);

        const result = await useCase.execute("task-1");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(TaskNotFoundError);
        expect(result.error.is("BackgroundTasks/Task/NotFoundError")).toBe(true);
    });

    it("AbortTask fails with the API's error, code and data unchanged", async () => {
        const container = createContainer(() => ({
            backgroundTasks: {
                abortTask: {
                    data: null,
                    error: {
                        code: "BackgroundTasks/Task/Abort",
                        message: "Cannot abort a task that is not pending or running!",
                        data: { id: "task-1", status: "success" }
                    }
                }
            }
        }));
        AbortTaskFeature.register(container);
        const { useCase } = AbortTaskFeature.resolve(container);

        const result = await useCase.execute({ id: "task-1" });

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        expect((error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(error.message).toBe("Cannot abort a task that is not pending or running!");
        if (!error.is("BackgroundTasks/Task/Abort")) {
            throw new Error("Expected the abort error.");
        }
        // Narrowed to `TaskAbortError`: `data` is typed.
        expect(error.data.status).toBe("success");
        expect(error.data).toEqual({ id: "task-1", status: "success" });
    });

    it("ListTasks returns items and meta", async () => {
        const meta = { cursor: "next", hasMoreItems: true, totalCount: 2 };
        const container = createContainer(() => ({
            backgroundTasks: { listTasks: { data: [task], meta, error: null } }
        }));
        ListTasksFeature.register(container);
        const { useCase } = ListTasksFeature.resolve(container);

        const result = await useCase.execute({ limit: 1 });

        expect(result.value).toEqual({ items: [task], meta });
    });

    it("ListTasks fails with the default gateway code when the request fails without one", async () => {
        const container = createContainer(() => {
            throw new Error("Network error: Failed to fetch");
        });
        ListTasksFeature.register(container);
        const { useCase } = ListTasksFeature.resolve(container);

        const result = await useCase.execute({});

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Core/Error/Unknown")).toBe(true);
        expect(result.error.message).toBe("Network error: Failed to fetch");
    });

    it("UpdateBackgroundTaskSettings fails with the API's validation issues", async () => {
        const issues = [{ field: "retentionDays", code: "too_big", message: "Too big." }];
        const container = createContainer(() => ({
            backgroundTasks: {
                updateSettings: {
                    data: null,
                    error: {
                        code: "BackgroundTasks/Task/ValidationError",
                        message: "Validation failed.",
                        data: { issues }
                    }
                }
            }
        }));
        UpdateBackgroundTaskSettingsFeature.register(container);
        const { useCase } = UpdateBackgroundTaskSettingsFeature.resolve(container);

        const result = await useCase.execute({ retentionDays: 10_000 });

        expect(result.isFail()).toBe(true);
        const error = result.error;
        if (!error.is("BackgroundTasks/Task/ValidationError")) {
            throw new Error("Expected the validation error.");
        }
        expect(error.data.issues).toEqual(issues);
    });
});
