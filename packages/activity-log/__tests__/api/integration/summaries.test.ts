import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Container } from "@webiny/di";
import type { Constructor } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { Ai } from "@webiny/api-core/features/ai/index.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ResolveAiCapabilityUseCase } from "@webiny/ai-powerups/api/features/Capabilities/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ListActivityRecordsRepository } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { DEFAULT_ACTIVITY_SUMMARY_CONFIG } from "~/api/features/summariseActivity/DefaultActivitySummaryConfig.js";
import { SUMMARISE_ACTIVITY_TASK_ID } from "~/api/features/summariseActivity/SummariseActivityTask.js";
import { SWEEP_STALE_SUMMARY_VALUES_TASK_ID } from "~/api/features/summariseActivity/SweepStaleSummaryValuesTask.js";
import { ActivitySummaryConfig } from "~/api/features/summariseActivity/index.js";
import { FakeTaskController } from "../support/FakeTaskController.js";
import { ARTICLE_TEST_MODEL_ID } from "./ArticleTestModel.js";
import { useCaptureRequest } from "./useCaptureRequest.js";

/*
 * Summaries inside a real entry write, on real storage. The fakes elsewhere can't show that a save
 * with prose in it lands its values on the record in the same write, that a second save joins the
 * first's run, or that the job's and the sweep's writes really clear the values on a stored record.
 *
 * AI Power-Ups is stood in for at its two seams, resolving the capability and generating text, so
 * the availability check and the job run as they do in production.
 */

const SENTENCE = "Rewrote the title and the author's name.";

const generateText = vi.fn(async (_params: { prompt: string }) => ({ text: SENTENCE }));

const request = useCaptureRequest({
    setup: container => {
        container.registerInstance(ResolveAiCapabilityUseCase, {
            execute: async () => {
                return Result.ok({
                    capabilityId: "cmsActivityLogSummary",
                    model: "anthropic/claude",
                    connection: { sdkName: "anthropic", apiKey: "k" },
                    roleId: "fast",
                    fellBackToStandard: false,
                    guidance: "",
                    additionalInstructions: ""
                });
            }
        } as never);
        container.registerInstance(Ai, { generateText } as never);
    }
});

/** Long enough to count as prose: the threshold is 200 characters on the longer side. */
const prose = (marker: string) => `${marker} `.repeat(60);

beforeEach(() => {
    request.tasks.clear();
    generateText.mockClear();
});

const unwrap = <T>(result: Result<T, unknown>, what: string): T => {
    if (result.isFail()) {
        throw new Error(`${what} failed: ${String(result.error)}`);
    }
    return result.value;
};

/** The CMS operations a test drives, bound to one request's container. */
class Cms {
    constructor(
        private readonly container: Container,
        readonly model: CmsModel
    ) {}

    static async in(container: Container): Promise<Cms> {
        const result = await container.resolve(GetModelUseCase).execute(ARTICLE_TEST_MODEL_ID);
        return new Cms(container, unwrap(result, "resolving the test model"));
    }

    async create(values: Record<string, unknown>): Promise<CmsEntry> {
        const create = this.container.resolve(CreateEntryUseCase);
        return unwrap(await create.execute(this.model, { values }), "create");
    }

    async update(id: string, values: Record<string, unknown>): Promise<CmsEntry> {
        const update = this.container.resolve(UpdateEntryUseCase);
        return unwrap(await update.execute(this.model, id, { values }), "update");
    }
}

const withCms = <T>(callback: (cms: Cms) => Promise<T>): Promise<T> => {
    return request.withContainer(async container => callback(await Cms.in(container)));
};

/** Every record for the entry, newest first, as storage holds them. */
const activity = (entryId: string): Promise<ActivityRecord[]> => {
    return request.withContainer(async container => {
        const result = await container.resolve(ListActivityRecordsRepository).execute({
            target: { type: "cms-entry", id: entryId },
            limit: 100
        });
        return unwrap(result, "listing activity").records;
    });
};

const updates = async (entryId: string) => {
    const records = await activity(entryId);
    return records.filter(record => record.action === "entry.update");
};

/** Runs a task's handler to the end of one run, in a request of its own, as the runner would. */
const runTask = (
    taskId: string,
    input: unknown,
    configure?: (container: Container) => void
): Promise<FakeTaskController> => {
    return request.withContainer(async container => {
        configure?.(container);

        const definition = container
            .resolveAll(TaskDefinition)
            .find(candidate => candidate.id === taskId)!;
        const handlerClass = definition.handler as Constructor<TaskHandler.Interface>;
        const handler = container.resolveImplementation(handlerClass);
        const controller = new FakeTaskController();

        await handler.run({ input, controller: controller.controller, definition } as never);

        return controller;
    });
};

/** Creates an entry and saves prose over it: the save a model is worth calling for. */
const proseSave = async () => {
    return withCms(async cms => {
        const created = await cms.create({ title: prose("one"), author: { name: "Ada" } });
        await cms.update(created.id, { title: prose("two"), author: { name: prose("author") } });
        return created;
    });
};

const summaryTriggers = () => {
    return request.tasks.triggered.filter(task => task.definition === SUMMARISE_ACTIVITY_TASK_ID);
};

describe("a save with prose in it", () => {
    it("lands both sides of each changed path on its record, and asks for a job", async () => {
        const created = await proseSave();
        const [update] = await updates(created.entryId);

        const values = update!.summaryState?.values ?? [];
        expect(values.map(value => value.path).sort()).toEqual(["author.name", "title"]);
        const title = values.find(value => value.path === "title");
        expect(title).toMatchObject({ label: "Title" });
        expect(title!.before).toContain("one");
        expect(title!.after).toContain("two");
        expect(update!.summaryState?.valuesWrittenOn).toBeTruthy();
        expect(update!.summary).toBeUndefined();
        expect(update!.isSummaryPending()).toBe(true);
    });

    it("hands the job identifiers and no content", async () => {
        const created = await proseSave();
        const [update] = await updates(created.entryId);

        expect(summaryTriggers()).toHaveLength(1);
        expect(summaryTriggers()[0]!.input).toEqual({
            recordId: update!.id,
            targetId: created.entryId,
            revision: created.id
        });
        expect(JSON.stringify(summaryTriggers()[0]!.input)).not.toContain("two");
    });
});

describe("the job", () => {
    it("stores the summary and clears the values in the same write", async () => {
        const created = await proseSave();

        const controller = await runTask(SUMMARISE_ACTIVITY_TASK_ID, summaryTriggers()[0]!.input);
        const [update] = await updates(created.entryId);

        expect(controller.calls.done).toHaveBeenCalled();
        expect(generateText.mock.calls[0]![0].prompt).toContain("author");
        expect(update!.summary).toBe(SENTENCE);
        expect(update!.summaryKind).toBe("ai");
        expect(update!.summaryState?.values).toBeUndefined();
        expect(update!.summaryState?.valuesWrittenOn).toBeUndefined();
        expect(update!.isSummaryPending()).toBe(false);
    });

    it("clears the values and falls back to the mechanical summary when the model fails", async () => {
        const created = await proseSave();
        generateText.mockRejectedValueOnce(new Error("provider timed out"));

        await runTask(SUMMARISE_ACTIVITY_TASK_ID, summaryTriggers()[0]!.input);
        const [update] = await updates(created.entryId);

        expect(update!.summaryKind).toBe("deterministic");
        expect(update!.summaryState?.reason).toBe("generation-failed");
        expect(update!.summaryState?.values).toBeUndefined();
    });

    it("leaves a record alone once its values are gone", async () => {
        const created = await proseSave();
        const input = summaryTriggers()[0]!.input;
        await runTask(SUMMARISE_ACTIVITY_TASK_ID, input);

        const again = await runTask(SUMMARISE_ACTIVITY_TASK_ID, input);
        const [update] = await updates(created.entryId);

        expect(again.doneMessage()).toContain("No values to summarise");
        expect(generateText).toHaveBeenCalledTimes(1);
        expect(update!.summary).toBe(SENTENCE);
    });
});

describe("the sweep", () => {
    /** A threshold behind now, so values written a moment ago count as abandoned. */
    const sweepEverything = (container: Container) => {
        container.registerInstance(ActivitySummaryConfig, {
            ...DEFAULT_ACTIVITY_SUMMARY_CONFIG,
            sweepThresholdMs: -60_000
        });
    };

    it("clears values whose job never ran, marked abandoned", async () => {
        const created = await proseSave();

        const controller = await runTask(SWEEP_STALE_SUMMARY_VALUES_TASK_ID, {}, sweepEverything);
        const [update] = await updates(created.entryId);

        expect(controller.calls.done.mock.calls[0]![1]).toMatchObject({ cleared: 1 });
        expect(update!.summaryState?.reason).toBe("abandoned");
        expect(update!.summaryState?.values).toBeUndefined();
        expect(update!.summary).toBeUndefined();
    });

    it("leaves values younger than the threshold", async () => {
        const created = await proseSave();

        await runTask(SWEEP_STALE_SUMMARY_VALUES_TASK_ID, {});
        const [update] = await updates(created.entryId);

        expect(update!.summaryState?.values).toHaveLength(2);
    });

    it("leaves the job nothing to do once it has swept", async () => {
        const created = await proseSave();
        await runTask(SWEEP_STALE_SUMMARY_VALUES_TASK_ID, {}, sweepEverything);

        const job = await runTask(SUMMARISE_ACTIVITY_TASK_ID, summaryTriggers()[0]!.input);
        const [update] = await updates(created.entryId);

        expect(job.doneMessage()).toContain("No values to summarise");
        expect(generateText).not.toHaveBeenCalled();
        expect(update!.summaryState?.reason).toBe("abandoned");
    });
});

describe("a run of saves", () => {
    it("joins the run instead of dispatching again, and carries no values of its own", async () => {
        const created = await proseSave();
        await withCms(async cms => {
            await cms.update(created.id, {
                title: prose("three"),
                author: { name: prose("author three") }
            });
        });

        const [newest, first] = await updates(created.entryId);

        // One job for the run, which is the whole of the debounce's value.
        expect(summaryTriggers()).toHaveLength(1);
        expect(newest!.summaryState).toEqual({ reason: "covered-by-run" });
        expect(newest!.summaryRunId).toBe(first!.id);
    });

    it("grows the first record's bundle to span the whole run", async () => {
        // The section's `_id` is sent back, as the admin does when it saves an item whole. Without
        // it the CMS mints a new id and the differ rightly reports the item replaced.
        const created = await withCms(async cms => {
            const entry = await cms.create({
                title: prose("one"),
                author: { name: "Ada" },
                sections: [{ heading: "A heading" }]
            });
            const [section] = entry.values.sections as { _id: string }[];

            await cms.update(entry.id, {
                title: prose("two"),
                author: { name: prose("author") },
                sections: [{ _id: section!._id, heading: "A heading" }]
            });
            await cms.update(entry.id, {
                title: prose("three"),
                author: { name: prose("author") },
                sections: [{ _id: section!._id, heading: prose("section") }]
            });

            return entry;
        });

        const saves = await updates(created.entryId);
        const first = saves[saves.length - 1]!;
        const values = first.summaryState?.values ?? [];
        const paths = values.map(value => value.path);

        expect(paths).toContain("title");
        expect(paths).toContain("author.name");
        expect(paths.some(path => path.endsWith("heading"))).toBe(true);

        // `title` spans the run, not only the save that last touched it.
        const title = values.find(value => value.path === "title")!;
        expect(title.before).toContain("one");
        expect(title.after).toContain("three");
    });
});

describe("a save no model would improve on", () => {
    const shortSave = async () => {
        const created = await withCms(async cms => {
            const entry = await cms.create({ title: "Starter", author: { name: "Ada" } });
            await cms.update(entry.id, { title: "Essential", author: { name: "Ada" } });
            return entry;
        });
        const [update] = await updates(created.entryId);
        return update!;
    };

    it("is described from its values inside the write, with nothing stored or dispatched", async () => {
        const update = await shortSave();

        expect(update.summary).toBe("Changed Title from “Starter” to “Essential”.");
        expect(update.summaryKind).toBe("deterministic");
        expect(update.summaryState).toEqual({ reason: "too-few-text-fields" });
        expect(summaryTriggers()).toHaveLength(0);
    });
});

describe("the write is never at risk", () => {
    it("saves the entry and records the activity when the run lookup throws", async () => {
        // Planning runs before the write. Contained only by the recorder's outer `try`, a planning
        // failure would cost the record along with the summary.
        const outcome = await request.withContainer(async container => {
            const cms = await Cms.in(container);
            const created = await cms.create({ title: prose("one"), author: { name: "Ada" } });

            const list = container.resolve(ListActivityRecordsRepository);
            const broken = vi.spyOn(list, "execute").mockImplementation(() => {
                throw new Error("the run lookup is down");
            });

            const updated = await container
                .resolve(UpdateEntryUseCase)
                .execute(cms.model, created.id, {
                    values: { title: prose("two"), author: { name: prose("author") } }
                });

            broken.mockRestore();

            return { updated, entryId: created.entryId };
        });

        expect(outcome.updated.isOk()).toBe(true);
        const [update] = await updates(outcome.entryId);
        expect(update).toBeDefined();
        // The plan failed, so the record went without a summary rather than without the record.
        expect(update!.summaryState).toBeUndefined();
        expect(summaryTriggers()).toHaveLength(0);
    });
});
