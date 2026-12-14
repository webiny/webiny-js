import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { GetTaskUseCase } from "@webiny/background-tasks/api";
import { ListTasksUseCase } from "@webiny/background-tasks/api";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { BuildTaskStatus as BuildTaskStatusImplementation } from "~/api/features/BuildTaskStatus/BuildTaskStatus.js";

interface TaskListWhere {
    id_in?: string[];
}

interface TaskListCall {
    where?: TaskListWhere;
}

const createStatus = (getResult: Result<any, any>, listResult: Result<any, any>) => {
    const listCalls: TaskListCall[] = [];
    const container = new Container();
    container.registerInstance(GetTaskUseCase, { execute: async () => getResult });
    container.registerInstance(ListTasksUseCase, {
        execute: async (params: TaskListCall) => {
            listCalls.push(params);
            return listResult;
        }
    });
    container.register(BuildTaskStatusImplementation);
    const status = container.resolve(BuildTaskStatus);
    return { status, listCalls };
};

const statusOf = async (result: Result<any, any>) =>
    createStatus(result, Result.ok({ items: [] })).status.isActive("task-1");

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

    it("lists the active tasks of several ids in one read", async () => {
        const { status, listCalls } = createStatus(
            task("pending"),
            Result.ok({
                items: [
                    { id: "task-1", taskStatus: "running" },
                    { id: "task-2", taskStatus: "failed" },
                    { id: "task-3", taskStatus: "pending" }
                ]
            })
        );
        const active = await status.listActive(["task-1", "task-2", "task-3"]);
        expect([...active.value!].sort()).toEqual(["task-1", "task-3"]);
        expect(listCalls).toHaveLength(1);
        expect(listCalls[0].where).toEqual({ id_in: ["task-1", "task-2", "task-3"] });
    });

    it("reads no tasks for an empty list and fails on a read error", async () => {
        const failing = createStatus(task("pending"), Result.fail(new Error("boom")));
        expect((await failing.status.listActive([])).value!.size).toBe(0);
        expect(failing.listCalls).toHaveLength(0);
        const failed = await failing.status.listActive(["task-1"]);
        expect(failed.isFail()).toBe(true);
        expect(failed.error!.message).toBe("boom");
    });
});
