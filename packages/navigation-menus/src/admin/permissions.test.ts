import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { NAVIGATION_MENU_PERMISSIONS_SCHEMA as ADMIN_SCHEMA } from "~/admin/permissions.js";
import { NAVIGATION_MENU_PERMISSIONS_SCHEMA as API_SCHEMA } from "~/api/permissions.js";

describe("admin permissions schema", () => {
    it("equals the API schema", () => {
        expect(ADMIN_SCHEMA).toEqual(API_SCHEMA);
    });

    it("uses the navigationMenus prefix with menu and settings entities", () => {
        expect(ADMIN_SCHEMA.prefix).toBe("navigationMenus");
        expect(ADMIN_SCHEMA.entities.map(entity => entity.id)).toEqual(["menu", "settings"]);
    });
});
