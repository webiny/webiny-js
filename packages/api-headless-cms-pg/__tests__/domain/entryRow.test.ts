import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsStorageEntry } from "@webiny/api-headless-cms/types/index.js";
import type { StorageOperationsCmsModel } from "@webiny/api-headless-cms/types/index.js";
import { EntryRow } from "~/domain/EntryRow.js";

const createRow = (values: Record<string, unknown>) => {
    const revision = { id: "a#0001", entryId: "a", modelId: "article", version: 1, values };
    return EntryRow.fromStored(revision, "root");
};

const readValues = (row: EntryRow) => JSON.parse(row.toColumns().data as unknown as string).values;

describe("EntryRow", () => {
    it("takes the tenant it's given, and defaults the flags", () => {
        const revision = { id: "a#0001", entryId: "a", modelId: "article", version: 1, values: {} };
        const { data, ...columns } = EntryRow.fromStored(
            { ...revision, isLatest: true, tenant: "other" } as typeof revision,
            "root"
        ).toColumns();

        expect(columns).toEqual({
            tenant: "root",
            model_id: "article",
            id: "a#0001",
            entry_id: "a",
            version: 1,
            is_latest: true,
            is_published: false,
            wby_deleted: false
        });
        expect(JSON.parse(data as unknown as string)).toMatchObject({ tenant: "root" });
    });

    it("keeps an entry's values by the ids they're stored under", () => {
        const model = {
            fields: [],
            convertValueKeyToStorage: ({ values }: { values: { title: string } }) => {
                return { "text@title": values.title };
            }
        } as unknown as StorageOperationsCmsModel;
        const entry = {
            id: "a#0001",
            entryId: "a",
            modelId: "article",
            version: 1,
            values: { title: "One" }
        } as unknown as CmsStorageEntry;

        const row = EntryRow.fromEntry(entry, model, "root");
        expect(row.toColumns()).toMatchObject({ tenant: "root", entry_id: "a" });
        expect(readValues(row)).toEqual({ "text@title": "One" });
    });

    it("gives a read row's entry its values by their field ids again", () => {
        const model = {
            fields: [],
            convertValueKeyFromStorage: ({ values }: { values: Record<string, unknown> }) => {
                return { title: values["text@title"] };
            }
        } as unknown as StorageOperationsCmsModel;
        const data = {
            id: "a#0001",
            entryId: "a",
            modelId: "article",
            version: 1,
            values: { "text@title": "One" }
        } as unknown as CmsStorageEntry;

        expect(EntryRow.toEntry({ data }, model)).toEqual({ ...data, values: { title: "One" } });
    });

    it("replaces only the characters jsonb refuses, wherever they are", () => {
        const row = createRow({
            nul: "a\u0000b",
            halves: ["x\ud83d", "\ude00y"],
            nested: { "key\u0000": "\\\u0000" }
        });
        expect(readValues(row.withStorableText())).toEqual({
            nul: "ab",
            halves: ["x\ufffd", "\ufffdy"],
            nested: { key: "\\" }
        });
    });

    it("stays the same row when all its text can be stored", () => {
        const row = createRow({ emoji: "😀", written: "\\u0000 \\ud83d", control: "\u0001\n" });
        expect(row.withStorableText()).toBe(row);
    });
});
