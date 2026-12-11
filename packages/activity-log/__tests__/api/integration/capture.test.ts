import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import type { Constructor } from "@webiny/di";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { CreateEntryRevisionFromUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { DeleteMultipleEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { RestoreEntryFromBinUseCase } from "@webiny/api-headless-cms/features/contentEntry/RestoreEntryFromBin/index.js";
import { UnpublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import { AppendActivityRecordRepository } from "~/api/features/activityRecords/AppendActivityRecord/index.js";
import { ListActivityRecordsRepository } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { PURGE_ACTIVITY_RECORDS_TASK_ID } from "~/api/features/purgeActivity/PurgeActivityRecordsTask.js";
import type { IPurgeActivityRecordsInput } from "~/api/features/purgeActivity/PurgeActivityRecordsTask.js";
import { ARTICLE_TEST_MODEL_ID } from "./ArticleTestModel.js";
import { useCaptureRequest } from "./useCaptureRequest.js";

/*
 * Capture along the path a real editor's entry takes. Every other test of capture runs against a
 * fake; the wiring between the CMS's events and the handlers is the one part a fake cannot
 * exercise, and the part most likely to be wrong. Diffing is covered by the unit tests; the
 * question here is whether the event arrives and the record lands.
 */

const request = useCaptureRequest();

beforeEach(() => {
    request.tasks.clear();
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
        private readonly model: CmsModel
    ) {}

    static async in(container: Container): Promise<Cms> {
        const result = await container.resolve(GetModelUseCase).execute(ARTICLE_TEST_MODEL_ID);
        return new Cms(container, unwrap(result, "resolving the test model"));
    }

    async create(values: Record<string, unknown>): Promise<CmsEntry> {
        const result = await this.container
            .resolve(CreateEntryUseCase)
            .execute(this.model, { values });
        return unwrap(result, "create");
    }

    async update(id: string, values: Record<string, unknown>): Promise<CmsEntry> {
        const result = await this.container
            .resolve(UpdateEntryUseCase)
            .execute(this.model, id, { values });
        return unwrap(result, "update");
    }

    async publish(id: string): Promise<void> {
        unwrap(
            await this.container.resolve(PublishEntryUseCase).execute(this.model, id),
            "publish"
        );
    }

    async unpublish(id: string): Promise<void> {
        const result = await this.container.resolve(UnpublishEntryUseCase).execute(this.model, id);
        unwrap(result, "unpublish");
    }

    async newRevisionFrom(id: string, values: Record<string, unknown>): Promise<CmsEntry> {
        const result = await this.container
            .resolve(CreateEntryRevisionFromUseCase)
            .execute(this.model, id, { values });
        return unwrap(result, "create revision from");
    }

    async trash(id: string): Promise<void> {
        const result = await this.container
            .resolve(DeleteEntryUseCase)
            .execute(this.model, id, { permanently: false });
        unwrap(result, "trash");
    }

    async restore(id: string): Promise<void> {
        const result = await this.container
            .resolve(RestoreEntryFromBinUseCase)
            .execute(this.model, id);
        unwrap(result, "restore");
    }

    async deletePermanently(id: string): Promise<void> {
        const result = await this.container
            .resolve(DeleteEntryUseCase)
            .execute(this.model, id, { permanently: true });
        unwrap(result, "delete");
    }

    async deleteInBulk(ids: string[]): Promise<void> {
        const result = await this.container
            .resolve(DeleteMultipleEntriesUseCase)
            .execute(this.model, { entries: ids });
        unwrap(result, "delete in bulk");
    }

    /** Every record for the entry, newest first. */
    async activity(entryId: string): Promise<ActivityRecord[]> {
        const result = await this.container.resolve(ListActivityRecordsRepository).execute({
            target: { type: "cms-entry", id: entryId },
            limit: 100
        });
        return unwrap(result, "listing activity").records;
    }
}

const withCms = <T>(callback: (cms: Cms) => Promise<T>): Promise<T> => {
    return request.withContainer(async container => callback(await Cms.in(container)));
};

/** Runs the triggered purge task to completion, as the task runner would. */
const runPurge = (input: unknown): Promise<unknown> => {
    return request.withContainer(async container => {
        const definition = container
            .resolveAll(TaskDefinition)
            .find(candidate => candidate.id === PURGE_ACTIVITY_RECORDS_TASK_ID)!;
        const handlerClass = definition.handler as Constructor<TaskHandler.Interface>;
        const handler = container.resolveImplementation(handlerClass);

        const controller = {
            runtime: { isAborted: () => false, isCloseToTimeout: () => false },
            response: {
                done: (message: string, output: unknown) => ({ status: "done", message, output }),
                continue: (next: unknown) => ({ status: "continue", input: next }),
                error: (error: unknown) => ({ status: "error", error }),
                aborted: () => ({ status: "aborted" })
            }
        };

        return handler.run({ input, controller, definition } as never);
    });
};

const actionsOf = (records: ActivityRecord[]) => records.map(record => record.action);

const pathsOf = (record: ActivityRecord | undefined) => {
    return (record?.changeset ?? []).map(change => change.path);
};

describe("capture, through a real entry write", () => {
    it("records a create, once", async () => {
        const records = await withCms(async cms => {
            const entry = await cms.create({ title: "First" });
            return cms.activity(entry.entryId);
        });

        expect(actionsOf(records)).toEqual(["entry.create"]);
    });

    it("records a save, naming the field that changed", async () => {
        const record = await withCms(async cms => {
            const entry = await cms.create({ title: "First" });
            await cms.update(entry.id, { title: "Second" });

            const records = await cms.activity(entry.entryId);
            return records.find(each => each.action === "entry.update");
        });

        expect(record!.changeset).toEqual([{ path: "title", label: "Title" }]);
    });

    it("keeps every value out of the record but its summary sentence", async () => {
        // The feature's central rule, against a real write: a record holds paths and labels, never
        // what a field held or became. The one exception is the summary, a sentence about the
        // change that quotes short values on purpose; the values it was written from are not kept.
        const records = await withCms(async cms => {
            const entry = await cms.create({ title: "Public", author: { name: "Lovelace" } });
            await cms.update(entry.id, {
                title: "Board pay rise of twelve percent",
                author: { name: "Grace Hopper" }
            });
            return cms.activity(entry.entryId);
        });

        const withoutSummaries = records.map(record => record.withoutSummary().toDto());
        const stored = JSON.stringify(withoutSummaries);
        for (const value of ["Public", "Lovelace", "Board pay rise", "Grace Hopper"]) {
            expect(stored).not.toContain(value);
        }
        expect(pathsOf(records[0])).toEqual(["title", "author.name"]);

        const update = records[0]!;
        expect(update.summary).toContain("Board pay rise");
        expect(update.summaryKind).toBe("deterministic");
        expect(update.summaryState?.values).toBeUndefined();
    });

    it("records a nested change at its full path", async () => {
        const record = await withCms(async cms => {
            const entry = await cms.create({ title: "T", author: { name: "Ada" } });
            await cms.update(entry.id, { title: "T", author: { name: "Grace" } });
            return (await cms.activity(entry.entryId))[0];
        });

        expect(record!.changeset).toEqual([{ path: "author.name", label: "Name" }]);
    });

    it("records a save that changed nothing with an empty changeset", async () => {
        const record = await withCms(async cms => {
            const entry = await cms.create({ title: "Same" });
            await cms.update(entry.id, { title: "Same" });
            return (await cms.activity(entry.entryId))[0];
        });

        expect(record!.action).toBe("entry.update");
        expect(record!.changeset).toEqual([]);
    });

    it("records a publish and an unpublish, neither carrying a changeset", async () => {
        const records = await withCms(async cms => {
            const entry = await cms.create({ title: "P" });
            await cms.publish(entry.id);
            await cms.unpublish(entry.id);
            return cms.activity(entry.entryId);
        });

        expect(actionsOf(records)).toEqual(["entry.unpublish", "entry.publish", "entry.create"]);
        expect(records[0]!.changeset).toEqual([]);
        expect(records[1]!.changeset).toEqual([]);
    });

    it("records a new revision, compared with the revision it came from", async () => {
        const record = await withCms(async cms => {
            const entry = await cms.create({ title: "One" });
            await cms.publish(entry.id);
            await cms.newRevisionFrom(entry.id, { title: "Two" });
            return (await cms.activity(entry.entryId))[0];
        });

        expect(record!.action).toBe("entry.revision.create");
        expect(pathsOf(record)).toEqual(["title"]);
    });

    it("records trashing as trashing, and restoring as restoring", async () => {
        const records = await withCms(async cms => {
            const entry = await cms.create({ title: "D" });
            await cms.trash(entry.id);
            await cms.restore(entry.id);
            return cms.activity(entry.entryId);
        });

        expect(actionsOf(records)).toEqual(["entry.restore", "entry.trash", "entry.create"]);
        expect(request.tasks.triggered).toEqual([]);
    });

    it("follows the entry across revisions, naming the revision on each record", async () => {
        const records = await withCms(async cms => {
            const first = await cms.create({ title: "One" });
            await cms.publish(first.id);
            const second = await cms.newRevisionFrom(first.id, { title: "Two" });
            await cms.update(second.id, { title: "Three" });
            return cms.activity(first.entryId);
        });

        expect(new Set(records.map(record => record.target.id)).size).toBe(1);
        expect(new Set(records.map(record => record.revision)).size).toBe(2);
    });

    it("attributes the record to the acting identity and labels the source", async () => {
        const record = await withCms(async cms => {
            const entry = await cms.create({ title: "A" });
            return (await cms.activity(entry.entryId))[0];
        });

        expect(record!.actor).toEqual({
            id: request.identity.id,
            type: request.identity.type,
            displayName: request.identity.displayName
        });
        // No task is running, so the source is the identity's type.
        expect(record!.source).toBe(request.identity.type);
    });
});

describe("an entry's life, from create to purge", () => {
    it("records create, update, publish and delete, then purges them all", async () => {
        const { entryId, records } = await withCms(async cms => {
            const entry = await cms.create({ title: "Draft" });
            await cms.update(entry.id, { title: "Final" });
            await cms.publish(entry.id);
            await cms.deletePermanently(entry.id);
            return { entryId: entry.entryId, records: await cms.activity(entry.entryId) };
        });

        expect(actionsOf(records)).toEqual([
            "entry.delete",
            "entry.publish",
            "entry.update",
            "entry.create"
        ]);

        expect(request.tasks.triggered).toEqual([
            {
                definition: PURGE_ACTIVITY_RECORDS_TASK_ID,
                input: { targetType: "cms-entry", targetIds: [entryId] }
            }
        ]);

        const outcome = await runPurge(request.tasks.triggered[0]!.input);
        expect(outcome).toMatchObject({ status: "done", output: { deleted: 4 } });

        expect(await withCms(cms => cms.activity(entryId))).toEqual([]);
    });

    it("purges only the deleted entry's records", async () => {
        const { deletedId, keptId } = await withCms(async cms => {
            const deleted = await cms.create({ title: "Goes" });
            const kept = await cms.create({ title: "Stays" });
            await cms.deletePermanently(deleted.id);
            return { deletedId: deleted.entryId, keptId: kept.entryId };
        });

        await runPurge(request.tasks.triggered[0]!.input);

        const kept = await withCms(cms => cms.activity(keptId));
        expect(actionsOf(kept)).toEqual(["entry.create"]);
        expect(await withCms(cms => cms.activity(deletedId))).toEqual([]);
    });

    it("records a bulk delete per entry under one correlation id, then purges them", async () => {
        const { ids, records } = await withCms(async cms => {
            const first = await cms.create({ title: "One" });
            const second = await cms.create({ title: "Two" });
            await cms.deleteInBulk([first.id, second.id]);

            const firstRecords = await cms.activity(first.entryId);
            const secondRecords = await cms.activity(second.entryId);
            return {
                ids: [first.entryId, second.entryId],
                records: [firstRecords[0]!, secondRecords[0]!]
            };
        });

        expect(actionsOf(records)).toEqual(["entry.delete", "entry.delete"]);
        expect(records[0]!.correlationId).toBe(records[1]!.correlationId);

        const input = request.tasks.triggered[0]!.input as IPurgeActivityRecordsInput;
        expect([...input.targetIds].sort()).toEqual([...ids].sort());

        await runPurge(input);

        for (const id of ids) {
            expect(await withCms(cms => cms.activity(id))).toEqual([]);
        }
    });
});

/*
 * Handlers run inline and awaited inside the entry write, so anything escaping a handler fails a
 * save that is already stored. Both failure shapes are exercised: they reach the writer through
 * different branches. The repository is a singleton of the request's container, so replacing its
 * method reaches the writer for that request only.
 */
describe("a recorder failure never fails a save", () => {
    const createWithBrokenRepository = (
        breakage: (repository: AppendActivityRecordRepository.Interface) => void,
        title: string
    ) => {
        return request.withContainer(async container => {
            const cms = await Cms.in(container);
            breakage(container.resolve(AppendActivityRecordRepository));
            return cms.create({ title });
        });
    };

    it("survives a repository that throws", async () => {
        const entry = await createWithBrokenRepository(repository => {
            repository.execute = () => {
                throw new Error("activity storage is down");
            };
        }, "Survives a throw");

        expect(entry.values.title).toBe("Survives a throw");
    });

    it("survives a repository that fails as a value", async () => {
        const entry = await createWithBrokenRepository(repository => {
            repository.execute = async () => {
                return Result.fail(new ActivityRecordPersistenceError(new Error("rejected")));
            };
        }, "Survives a failure");

        expect(entry.values.title).toBe("Survives a failure");
    });
});
