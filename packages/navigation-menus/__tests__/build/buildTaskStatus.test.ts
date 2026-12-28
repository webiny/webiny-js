import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { GetTaskUseCase } from "@webiny/background-tasks/api";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { BuildTaskStatus as BuildTaskStatusImplementation } from "~/api/features/BuildTaskStatus/BuildTaskStatus.js";

const createStatus = (getTask: (taskId: string) => Result<any, any>) => {
    const container = new Container();
    container.registerInstance(GetTaskUseCase, {
        execute: async (taskId: string) => getTask(taskId)
    });
    container.register(BuildTaskStatusImplementation);
    return container.resolve(BuildTaskStatus);
};

const statusOf = async (result: Result<any, any>) =>
    createStatus(() => result).isActive("task-1");

const task = (taskStatus: string) => Result.ok({ id: "task-1", taskStatus });

describe("BuildTaskStatus", () => {
    it("treats a missing task as inactive", async () => {
        const error = Object.assign(new Error("Task not found."), {
            code: "BackgroundTasks/Task/NotFoundError"
        });
        expect(await statusOf(Result.fail(error))).toBe(false);
    });

    it("treats a persistence error as active", async () => {
        const error = Object.assign(new Error("boom"), {
            code: "BackgroundTasks/Task/PersistenceError"
        });
        expect(await statusOf(Result.fail(error))).toBe(true);
    });

    it("treats pending and running as active", async () => {
        expect(await statusOf(task("pending"))).toBe(true);
        expect(await statusOf(task("running"))).toBe(true);
    });

    it("treats finished statuses as inactive", async () => {
        expect(await statusOf(task("success"))).toBe(false);
        expect(await statusOf(task("failed"))).toBe(false);
        expect(await statusOf(task("aborted"))).toBe(false);
    });

    it("returns pending and running tasks", async () => {
        const results = new Map<string, Result<any, any>>([
            ["a", task("pending")],
            ["b", task("running")],
            ["c", task("success")]
        ]);
        const missing = Object.assign(new Error("Task not found."), {
            code: "BackgroundTasks/Task/NotFoundError"
        });
        const status = createStatus(taskId => results.get(taskId) ?? Result.fail(missing));

        const active = await status.listActive(["a", "b", "c", "gone"]);

        expect(active.value).toEqual(new Set(["a", "b"]));
    });

    it("fails when a task cannot be read", async () => {
        const error = Object.assign(new Error("boom"), {
            code: "BackgroundTasks/Task/PersistenceError"
        });
        const status = createStatus(() => Result.fail(error));

        const active = await status.listActive(["task-1"]);

        expect(active.isFail()).toBe(true);
        expect(active.error!.message).toBe("boom");
    });
});
