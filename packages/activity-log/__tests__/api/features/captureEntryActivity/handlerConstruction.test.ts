import { readdirSync } from "node:fs";
import { readFileSync } from "node:fs";
import { statSync } from "node:fs";
import { join } from "node:path";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Constructor } from "@webiny/di";
import { Container } from "@webiny/di";
import { WcpContext } from "@webiny/api-core/features/wcp/WcpContext/index.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { EntryAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { EntryAfterDeleteMultipleEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { EntryAfterUpdateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { Extension } from "~/api/Extension.js";
import { DependencyScan } from "../../support/DependencyScan.js";
import { minimalContainer } from "./minimalContainer.js";
import { PLATFORM_DEPENDENCIES } from "./minimalContainer.js";

/*
 * Constructing a handler is a separate failure from running one, and the containment tests cannot
 * see it. The CMS resolves every handler for an event before invoking any, so a required
 * dependency that is not registered throws during resolution: inside the write, before any `try`
 * in a handler exists. The source commit's purge handler had exactly this with `TaskService`, which
 * would have failed every permanent delete in a project without background tasks.
 *
 * Two guards: the first builds everything against the bare minimum; the second reads the source,
 * so a handler nobody added to the first still cannot bring in a required dependency unnoticed.
 */

/** Abstractions the extension registers itself, so they are present whenever it is. */
const SELF_REGISTERED = [
    "AppendActivityRecordUseCase",
    "AppendActivityRecordRepository",
    "ListActivityRecordsUseCase",
    "ListActivityRecordsRepository",
    "ActivityChangesetFilter",
    "ActivitySummaryVisibility",
    "ActivityLogPermissions",
    "DeleteActivityRecordsUseCase",
    "DeleteActivityRecordsRepository",
    "SettleActivitySummaryUseCase",
    "SettleActivitySummaryRepository",
    "ExtendActivitySummaryValuesUseCase",
    "ExtendActivitySummaryValuesRepository",
    "FindStaleActivityRecordsUseCase",
    "FindStaleActivityRecordsRepository",
    "EntryDiffer",
    "ActivityWriter",
    "ActivitySourceResolver",
    "EntryActivityRecorder",
    "ReviewActivityRecorder",
    "ActivityPurgeScheduler",
    "ActivitySummaryConfig",
    "SummaryModelAvailability",
    "SummaryDispatcher"
];

describe("guard 3: everything constructs against the bare minimum", () => {
    it("resolves every task definition, and builds each one's handler", () => {
        // The runner builds a definition's handler separately, so resolving definitions alone
        // proves nothing about whether their handlers can be built.
        const container = minimalContainer();
        const definitions = container.resolveAll(TaskDefinition);

        const ids = definitions.map(definition => definition.id);

        expect(ids).toContain("activityLogPurgeTargetRecords");
        expect(ids).toContain("activityLogSummariseSave");
        expect(ids).toContain("activityLogSweepStaleValues");
        for (const definition of definitions) {
            const handler = definition.handler as Constructor<TaskHandler.Interface>;
            expect(() => container.resolveImplementation(handler)).not.toThrow();
        }
    });

    it("registers two handlers on the delete event, recording and cleanup", () => {
        // Separate handlers, so that neither can prevent the other from running.
        const container = minimalContainer();

        expect(container.resolveAll(EntryAfterDeleteEventHandler)).toHaveLength(2);
        expect(container.resolveAll(EntryAfterDeleteMultipleEventHandler)).toHaveLength(2);
    });

    it("registers nothing at all without the activity log licence", () => {
        const container = minimalContainer({ licensed: false });

        expect(container.resolveAll(EntryAfterUpdateEventHandler)).toEqual([]);
        expect(container.resolveAll(TaskDefinition)).toEqual([]);
    });

    it("gates on the activity log specifically", () => {
        const asked: string[] = [];
        const container = new Container();
        container.registerInstance(WcpContext, {
            canUseActivityLog: () => {
                asked.push("canUseActivityLog");
                return false;
            }
        } as never);

        Extension.register(container);

        expect(asked).toEqual(["canUseActivityLog"]);
    });
});

describe("guard 4: no required dependency outside the platform", () => {
    const SRC = join(import.meta.dirname, "../../../../src/api");

    const sourceFiles = (): string[] => {
        const files: string[] = [];

        const walk = (dir: string): void => {
            for (const name of readdirSync(dir)) {
                const path = join(dir, name);
                if (statSync(path).isDirectory()) {
                    walk(path);
                    continue;
                }
                if (name.endsWith(".ts")) {
                    files.push(path);
                }
            }
        };

        walk(SRC);

        return files;
    };

    const requiredDependencies = (): { file: string; token: string }[] => {
        const found: { file: string; token: string }[] = [];

        for (const file of sourceFiles()) {
            for (const token of DependencyScan.requiredTokens(readFileSync(file, "utf8"))) {
                found.push({ file: file.slice(SRC.length + 1), token });
            }
        }

        return found;
    };

    it("finds dependency declarations, so the guard cannot pass vacuously", () => {
        expect(requiredDependencies().length).toBeGreaterThan(10);
    });

    it("declares every required dependency inside the platform", () => {
        const allowed = new Set([...PLATFORM_DEPENDENCIES, ...SELF_REGISTERED]);
        const offenders = requiredDependencies().filter(({ token }) => !allowed.has(token));

        expect(
            offenders,
            `Required dependencies outside the platform:\n` +
                offenders.map(offender => `  ${offender.file}: ${offender.token}`).join("\n") +
                `\n\nA handler is built before it runs, so a dependency that may be absent fails ` +
                `the write. Declare it as [Token, { optional: true }] and handle its absence, or ` +
                `add it to PLATFORM_DEPENDENCIES with a reason if it truly is always present.`
        ).toEqual([]);
    });

    it("keeps the two dependencies background tasks provide optional", () => {
        const required = requiredDependencies().map(({ token }) => token);

        expect(required).not.toContain("TaskService");
        expect(required).not.toContain("TaskExecutionContext");
    });
});
