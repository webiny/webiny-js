import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TaskExecutionContext } from "@webiny/background-tasks/api/features/TaskExecutionContext/index.js";
import { ActivitySourceResolver } from "~/api/features/writeActivity/index.js";
import { ActivitySourceResolver as ActivitySourceResolverImpl } from "~/api/features/writeActivity/ActivitySourceResolver.js";

/*
 * Background tasks and scheduled actions run as the person who started them, so the identity
 * alone cannot tell a scheduled publish from a hand-clicked one. The running task can.
 */

interface Options {
    identity?: { type: string; anonymous?: boolean };
    /** Omitted: background tasks are not registered at all. */
    task?: { definitionId?: string } | "idle";
}

const resolve = (options: Options = {}): string => {
    const container = new Container();
    const identity = options.identity ?? { type: "admin" };

    container.registerInstance(IdentityContext, {
        getIdentity: () => ({ type: identity.type, isAnonymous: () => identity.anonymous === true })
    } as never);

    if (options.task === "idle") {
        container.registerInstance(TaskExecutionContext, {
            get store() {
                throw new Error("No task is running.");
            }
        } as never);
    } else if (options.task) {
        const task = options.task;
        container.registerInstance(TaskExecutionContext, {
            store: { getTask: () => task }
        } as never);
    }

    container.register(ActivitySourceResolverImpl);

    const source = container.resolve(ActivitySourceResolver).resolve();

    return source.toString();
};

describe("ActivitySourceResolver", () => {
    it("names the task definition when a task is running", () => {
        expect(resolve({ task: { definitionId: "hcmsBulkListPublishEntries" } })).toBe(
            "task:hcmsBulkListPublishEntries"
        );
    });

    it("says task when the running task has no definition id", () => {
        expect(resolve({ task: {} })).toBe("task");
    });

    it("falls back to the identity's type when no task is running", () => {
        expect(resolve({ task: "idle", identity: { type: "api-key" } })).toBe("api-key");
    });

    it("uses the identity's type when background tasks are not registered", () => {
        expect(resolve({ identity: { type: "admin" } })).toBe("admin");
    });

    it("says system for an anonymous write outside any task", () => {
        expect(resolve({ identity: { type: "anonymous", anonymous: true } })).toBe("system");
    });
});
