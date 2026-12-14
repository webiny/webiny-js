import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WHERE_OPERATORS as ADMIN_WHERE_OPERATORS } from "@webiny/navigation-menus/admin/domain/listQuery/whereOperators.js";
import { WHERE_OPERATORS as API_WHERE_OPERATORS } from "~/api/domain/parseWhereKey.js";

// The admin keeps a copy of the server's where-key operators (admin code never imports API code).
describe("where operators", () => {
    it("the core admin list matches the CMS server list item by item", () => {
        expect(ADMIN_WHERE_OPERATORS.length).toBe(API_WHERE_OPERATORS.length);
        API_WHERE_OPERATORS.forEach((operator, index) => {
            expect(ADMIN_WHERE_OPERATORS[index]).toBe(operator);
        });
    });
});
