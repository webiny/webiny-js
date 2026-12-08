import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CmsModelField } from "@webiny/api-headless-cms/types";
import { createPlainObjectPathPlugin } from "@webiny/api-headless-cms-storage";

describe("dynamodb path plain object", () => {
    it("should get the plain object path", () => {
        const plugin = createPlainObjectPathPlugin();

        const result = plugin.createPath({
            field: {
                storageId: "authors",
                settings: {
                    path: "createdBy.id"
                }
            } as unknown as CmsModelField
        });

        expect(result).toEqual("createdBy.id");
    });

    it("should throw an error when no path in the settings", () => {
        const plugin = createPlainObjectPathPlugin();

        expect(() => {
            plugin.createPath({
                field: {
                    settings: {}
                } as unknown as CmsModelField
            });
        }).toThrow("Missing path settings value.");
    });
});
