import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { CompressionHandler } from "@webiny/utils/exports/api.js";
import { CompressionFeature } from "@webiny/utils/features/compression/feature.js";
import { EntryItems } from "~/domain/EntryItems.js";

const container = new Container();
CompressionFeature.register(container);
const compression = container.resolve(CompressionHandler);

const createItem = (SK: string, version: number, values: Record<string, unknown> = {}) => ({
    SK,
    data: { id: `entry#000${version}`, version, modelId: "article", values }
});

const readValues = async (values: Record<string, unknown>) => {
    const items = EntryItems.from("entry", [createItem("REV#0001", 1, values)]);
    const entry = await items.toStoredEntry(compression);
    return entry!.revisions[0].data.values;
};

describe("EntryItems", () => {
    it("takes the latest and the published revision from their own items", async () => {
        const items = EntryItems.from("entry", [
            createItem("L", 3),
            createItem("P", 2),
            createItem("REV#0001", 1),
            createItem("REV#0002", 2),
            createItem("REV#0003", 3)
        ]);
        const entry = await items.toStoredEntry(compression);

        expect(entry).toMatchObject({ modelId: "article", entryId: "entry" });
        expect(
            entry!.revisions.map(({ isLatest, isPublished }) => [isLatest, isPublished])
        ).toEqual([
            [false, false],
            [false, true],
            [true, false]
        ]);
    });

    it("finds nothing when the entry was just deleted", async () => {
        expect(await EntryItems.from("entry", []).toStoredEntry(compression)).toBeNull();
    });

    it("decompresses values, also nested ones and lists", async () => {
        const text = await compression.compress("A long text");
        const list = await compression.compress(JSON.stringify(["One", "Two"]));
        const values = await readValues({
            text,
            texts: { ...(list as object), isArray: true },
            blocks: [{ text }, { inner: { text } }]
        });

        expect(values).toEqual({
            text: "A long text",
            texts: ["One", "Two"],
            blocks: [{ text: "A long text" }, { inner: { text: "A long text" } }]
        });
    });

    it("keeps what a decompressed JSON value holds, even if it looks compressed", async () => {
        const json = { nested: await compression.compress("Not to be read") };
        const values = await readValues({ json: await compression.compress(json) });
        expect(values).toEqual({ json });
    });

    it("keeps a value that looks compressed but isn't", async () => {
        const json = { compression: "gzip", value: "not compressed" };
        expect(await readValues({ json })).toEqual({ json });
    });

    it("keeps a JSON value that has all the keys of a compressed list but isn't one", async () => {
        const { value } = await compression.compress("Not a list");
        const values = {
            unknown: { compression: "zstd", value: "text", isArray: true },
            flag: { compression: "gzip", value, isArray: "yes" },
            text: { compression: "gzip", value, isArray: true }
        };
        // The storage doesn't compress them, because they have a `compression` already.
        for (const json of Object.values(values)) {
            expect(await compression.compress(json)).toBe(json);
        }
        expect(await readValues(values)).toEqual(values);
    });

    it("keeps an object that only has some of the same keys", async () => {
        const object = { compression: "gzip", value: "high", unit: "bar" };
        expect(await readValues({ object })).toEqual({ object });
    });
});
