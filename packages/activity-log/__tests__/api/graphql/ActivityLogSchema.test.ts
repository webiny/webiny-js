import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { ARTICLE_TEST_MODEL_ID } from "../integration/ArticleTestModel.js";
import { useActivityLogApi } from "../integration/useActivityLogApi.js";

/*
 * The timeline query end to end: the real extension behind its licence gate, real CMS entries,
 * real permissions. Identities differ only in what they were granted.
 */

const EDITOR = { id: "editor-1", type: "admin", displayName: "Grace Editor" };

const LIST_RECORDS = /* GraphQL */ `
    query ListRecords(
        $targetType: String!
        $targetId: ID!
        $modelId: ID!
        $actorId: String
        $limit: Int
        $after: String
    ) {
        activityLog {
            listRecords(
                targetType: $targetType
                targetId: $targetId
                modelId: $modelId
                actorId: $actorId
                limit: $limit
                after: $after
            ) {
                data {
                    id
                    targetType
                    targetId
                    revision
                    action
                    actor {
                        id
                        type
                        displayName
                    }
                    changeset {
                        path
                        label
                    }
                    summary
                    summaryRunId
                    summaryPending
                }
                meta {
                    cursor
                    hasMoreItems
                }
                error {
                    code
                }
            }
        }
    }
`;

interface ListRecordsResponse {
    data: {
        activityLog: {
            listRecords: {
                data: {
                    id: string;
                    targetId: string;
                    action: string;
                    actor: { id: string; type: string; displayName: string };
                    changeset: { path: string; label: string }[];
                    summaryRunId: string;
                    summaryPending: boolean;
                }[];
                meta: { cursor: string | null; hasMoreItems: boolean } | null;
                error: { code: string } | null;
            };
        } | null;
    } | null;
    errors?: { message: string }[];
}

const editor = useActivityLogApi({ identity: EDITOR, permissions: [{ name: "*" }] });

/** Creates an entry and saves it once more, so its timeline has two records. */
const createEditedEntry = async (title: string): Promise<string> => {
    return editor.withContainer(async container => {
        const model = await container.resolve(GetModelUseCase).execute(ARTICLE_TEST_MODEL_ID);
        if (model.isFail()) {
            throw new Error(model.error.message);
        }

        const created = await container
            .resolve(CreateEntryUseCase)
            .execute(model.value, { values: { title } });
        if (created.isFail()) {
            throw new Error(created.error.message);
        }

        const updated = await container
            .resolve(UpdateEntryUseCase)
            .execute(model.value, created.value.id, { values: { title: `${title}, edited` } });
        if (updated.isFail()) {
            throw new Error(updated.error.message);
        }

        return created.value.entryId;
    });
};

const trash = async (entryId: string): Promise<void> => {
    await editor.withContainer(async container => {
        const model = await container.resolve(GetModelUseCase).execute(ARTICLE_TEST_MODEL_ID);
        if (model.isFail()) {
            throw new Error(model.error.message);
        }

        const trashed = await container
            .resolve(DeleteEntryUseCase)
            .execute(model.value, entryId, { permanently: false });
        if (trashed.isFail()) {
            throw new Error(trashed.error.message);
        }
    });
};

const listAs = async (
    api: ReturnType<typeof useActivityLogApi>,
    variables: Record<string, unknown>
) => {
    const body = await api.query<ListRecordsResponse>(LIST_RECORDS, {
        targetType: "cms-entry",
        modelId: ARTICLE_TEST_MODEL_ID,
        ...variables
    });

    expect(body.errors).toBeUndefined();

    return body.data!.activityLog!.listRecords;
};

let entryId = "";

beforeEach(async () => {
    entryId = await createEditedEntry("Timeline article");
});

describe("reading a timeline, by what the reader was granted", () => {
    it("returns the entry's records, newest first, to a reader with full access", async () => {
        const response = await listAs(editor, { targetId: entryId });

        expect(response.error).toBeNull();
        expect(response.data.map(row => row.action)).toEqual(["entry.update", "entry.create"]);
        expect(response.data[0]!.actor).toEqual({
            id: "editor-1",
            type: "admin",
            displayName: "Grace Editor"
        });
        expect(response.data[0]!.changeset).toEqual([{ path: "title", label: "Title" }]);
    });

    it("returns the records with the actor blanked to a reader with the timeline permission only", async () => {
        const reader = useActivityLogApi({
            permissions: [{ name: "cms.*" }, { name: "activityLog.timeline" }]
        });

        const response = await listAs(reader, { targetId: entryId });

        expect(response.error).toBeNull();
        expect(response.data).toHaveLength(2);
        for (const row of response.data) {
            expect(row.actor).toEqual({ id: "", type: "", displayName: "" });
        }
        expect(JSON.stringify(response.data)).not.toContain("Grace Editor");
    });

    it("shows the actor to a reader with both permissions", async () => {
        const reader = useActivityLogApi({
            permissions: [
                { name: "cms.*" },
                { name: "activityLog.timeline" },
                { name: "activityLog.actor" }
            ]
        });

        const response = await listAs(reader, { targetId: entryId });

        expect(response.data[0]!.actor.displayName).toBe("Grace Editor");
    });

    it("refuses a reader who can read the entry but has no activity log permission", async () => {
        const reader = useActivityLogApi({ permissions: [{ name: "cms.*" }] });

        const response = await listAs(reader, { targetId: entryId });

        expect(response.data).toBeNull();
        expect(response.error?.code).toBe("ActivityLog/Timeline/NotAuthorized");
    });

    it("refuses a reader with the activity log permissions who can't read the entry", async () => {
        const reader = useActivityLogApi({ permissions: [{ name: "activityLog.*" }] });

        const response = await listAs(reader, { targetId: entryId });

        expect(response.error?.code).toBe("ActivityLog/Timeline/NotAuthorized");
    });

    it("answers a reader without access the same for an entry that doesn't exist", async () => {
        const reader = useActivityLogApi({ permissions: [{ name: "cms.*" }] });

        const response = await listAs(reader, { targetId: "no-such-entry" });

        expect(response.error?.code).toBe("ActivityLog/Timeline/NotAuthorized");
    });
});

describe("filtering by person", () => {
    it("narrows the timeline to one actor for a reader who may see actors", async () => {
        const matching = await listAs(editor, { targetId: entryId, actorId: "editor-1" });
        const other = await listAs(editor, { targetId: entryId, actorId: "someone-else" });

        expect(matching.data).toHaveLength(2);
        expect(other.data).toHaveLength(0);
    });

    it("is refused for a reader who may not see actors", async () => {
        const reader = useActivityLogApi({
            permissions: [{ name: "cms.*" }, { name: "activityLog.timeline" }]
        });

        const response = await listAs(reader, { targetId: entryId, actorId: "editor-1" });

        expect(response.error?.code).toBe("ActivityLog/Timeline/NotAuthorized");
    });
});

describe("the target", () => {
    it("is not found in a model it doesn't belong to", async () => {
        const response = await listAs(editor, { targetId: entryId, modelId: "noSuchModel" });

        expect(response.error?.code).toBe("ActivityLog/Target/NotFound");
    });

    it("is not found when it doesn't exist", async () => {
        const response = await listAs(editor, { targetId: "no-such-entry" });

        expect(response.error?.code).toBe("ActivityLog/Target/NotFound");
    });

    it("is not found for a target type that has no timelines", async () => {
        const response = await listAs(editor, { targetId: entryId, targetType: "wb-page" });

        expect(response.error?.code).toBe("ActivityLog/Target/NotFound");
    });

    it("keeps its timeline readable once it is in the bin", async () => {
        // Trashing and restoring are recorded; that history is often what someone is looking for.
        const binnedId = await createEditedEntry("Binned article");
        await trash(binnedId);

        const response = await listAs(editor, { targetId: binnedId });

        expect(response.error).toBeNull();
        expect(response.data.map(row => row.action)).toEqual([
            "entry.trash",
            "entry.update",
            "entry.create"
        ]);
    });
});

describe("paging", () => {
    it("pages with the cursor it hands out", async () => {
        const first = await listAs(editor, { targetId: entryId, limit: 1 });

        expect(first.data.map(row => row.action)).toEqual(["entry.update"]);
        expect(first.meta?.hasMoreItems).toBe(true);

        const second = await listAs(editor, {
            targetId: entryId,
            limit: 1,
            after: first.meta?.cursor
        });

        expect(second.data.map(row => row.action)).toEqual(["entry.create"]);
    });
});

describe("what the schema offers", () => {
    const fieldsOf = async (typeName: string) => {
        const body = await editor.query(
            /* GraphQL */ `
                query Type($name: String!) {
                    __type(name: $name) {
                        fields {
                            name
                            description
                        }
                    }
                }
            `,
            { name: typeName }
        );
        return body.data.__type.fields as { name: string; description: string | null }[];
    };

    it("offers the summary, whether one is coming, and the run, never null", async () => {
        const body = await editor.query(/* GraphQL */ `
            {
                __type(name: "ActivityLogRecord") {
                    fields {
                        name
                        type {
                            kind
                        }
                    }
                }
            }
        `);
        const fields = body.data.__type.fields as { name: string; type: { kind: string } }[];
        const kindOf = (name: string) => fields.find(field => field.name === name)?.type.kind;

        expect(kindOf("summary")).toBe("SCALAR");
        expect(kindOf("summaryPending")).toBe("NON_NULL");
        // Non-null because every record has exactly one run, so no client needs a fallback.
        expect(kindOf("summaryRunId")).toBe("NON_NULL");
    });

    it.each([
        ["summaryState", "the summary job's bookkeeping"],
        ["summaryValues", "the stored values"],
        ["values", "the values themselves"],
        ["valuesWrittenOn", "when the values were written"],
        ["summaryTaskId", "the dispatched task"]
    ])("never offers %s, %s", async name => {
        const fields = await fieldsOf("ActivityLogRecord");

        expect(fields.map(field => field.name)).not.toContain(name);
    });

    it("tells a client that a summary may quote content", async () => {
        // The changeset never carries values. A summary is the exception, and a client author
        // reading the schema needs to know.
        const fields = await fieldsOf("ActivityLogRecord");
        const summary = fields.find(field => field.name === "summary");

        expect(summary?.description).toContain("may quote content");
    });

    it("has no activity log at all without the licence", async () => {
        const unlicensed = useActivityLogApi({ permissions: [{ name: "*" }], licensed: false });

        const body = await unlicensed.query(/* GraphQL */ `
            {
                __type(name: "Query") {
                    fields {
                        name
                    }
                }
            }
        `);
        const names = (body.data.__type.fields as { name: string }[]).map(field => field.name);

        expect(names).not.toContain("activityLog");
    });
});
