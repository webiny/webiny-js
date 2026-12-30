import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { GraphQLSchema } from "graphql";
import { CmsSchemaCacheLimit } from "~/domain/schemaCache/CmsSchemaCacheLimit.js";
import { CmsSchemaCache } from "~/graphql/getSchema/CmsSchemaCache.js";

const KEY = "key";

describe("CMS schema cache", () => {
    let cache: CmsSchemaCache;

    const add = (id: string, modelCount: number, maxModels: number, key = KEY) => {
        const schema = new GraphQLSchema({});
        const limit = CmsSchemaCacheLimit.from(maxModels);
        cache.set({ id, key, schema, modelCount, limit });
        return schema;
    };

    const isCached = (id: string) => cache.get(id, KEY) !== undefined;

    beforeEach(() => {
        cache = new CmsSchemaCache();
    });

    it("should stop growing at the limit, counting models and not schemas", () => {
        const ids = Array.from({ length: 50 }, (_, index) => `tenant-${index}`);
        for (const id of ids) {
            add(id, 10, 100);
        }

        expect(ids.filter(isCached)).toEqual(ids.slice(-10));
    });

    it("should drop as many small schemas as a large one needs", () => {
        add("a", 10, 60);
        add("b", 10, 60);
        add("c", 10, 60);
        add("large", 50, 60);

        expect(["a", "b", "c", "large"].filter(isCached)).toEqual(["c", "large"]);
    });

    it("should drop the least recently used schema first", () => {
        const first = add("a", 10, 30);
        add("b", 10, 30);
        add("c", 10, 30);

        expect(cache.get("a", KEY)).toBe(first);
        add("d", 10, 30);

        expect(["a", "b", "c", "d"].filter(isCached)).toEqual(["a", "c", "d"]);
    });

    it("should keep the schema just built when it is over the limit alone", () => {
        add("a", 10, 100);
        const large = add("large", 150, 100);

        expect(isCached("a")).toBe(false);
        expect(cache.get("large", KEY)).toBe(large);

        add("b", 10, 100);

        expect(["large", "b"].filter(isCached)).toEqual(["b"]);
    });

    it("should count a replaced schema once", () => {
        add("a", 10, 30);
        add("b", 10, 30, "old key");
        add("b", 20, 30);

        expect(["a", "b"].filter(isCached)).toEqual(["a", "b"]);
    });

    it("should not return a schema built for another key", () => {
        add("a", 10, 30, "old key");

        expect(isCached("a")).toBe(false);
    });

    it("should limit schemas without models too", () => {
        add("a", 0, 2);
        add("b", 0, 2);
        add("c", 0, 2);

        expect(["a", "b", "c"].filter(isCached)).toEqual(["b", "c"]);
    });
});
