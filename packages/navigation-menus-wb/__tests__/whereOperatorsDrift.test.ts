import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { z } from "zod";
import { WHERE_OPERATORS as ADMIN_WHERE_OPERATORS } from "@webiny/navigation-menus/admin/domain/listQuery/whereOperators.js";
import { PageListQuerySchema } from "~/api/domain/PageListQuerySchema.js";

const GROUP_KEYS = ["AND", "OR"];

/** The condition keys the server accepts at the top of `where`. */
const whereConditionKeys = (): string[] => {
    const schema = PageListQuerySchema.schema;
    if (!(schema instanceof z.ZodObject)) {
        throw new Error("The page list query schema is not an object.");
    }
    const where = schema.shape.where;
    if (!(where instanceof z.ZodOptional)) {
        throw new Error("The page list where is not optional.");
    }
    const conditions = where.unwrap();
    if (!(conditions instanceof z.ZodObject)) {
        throw new Error("The page list where is not an object.");
    }
    return Object.keys(conditions.shape).filter(key => !GROUP_KEYS.includes(key));
};

// The admin reads WB where keys with its own operator list (admin code never imports API code).
describe("where operators", () => {
    it("every WB page list where key is a plain field or ends in an admin operator", () => {
        const keys = whereConditionKeys();
        expect(keys.length).toBeGreaterThan(0);
        for (const key of keys) {
            const separator = key.indexOf("_");
            if (separator === -1) {
                continue;
            }
            expect(ADMIN_WHERE_OPERATORS).toContain(key.slice(separator + 1));
        }
    });
});
