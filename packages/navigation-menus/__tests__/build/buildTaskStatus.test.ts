import { describe, it, expect } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { GetTaskUseCase } from "@webiny/background-tasks/api";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { BuildTaskStatus as BuildTaskStatusImplementation } from "~/api/features/BuildTaskStatus/BuildTaskStatus.js";

const statusOf = async (result: Result<any, any>) => {
    const container = new Container();
    container.registerInstance(GetTaskUseCase, { execute: async () => result });
    container.register(BuildTaskStatusImplementation);
    const status = container.resolve(BuildTaskStatus) as BuildTaskStatus.Interface;
    return status.isActive("task-1");
};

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
});

