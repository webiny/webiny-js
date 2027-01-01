import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ObjectCount } from "~/setup/ObjectCount.js";

describe("ObjectCount", () => {
    it("is three, unless the project sets another number", () => {
        expect(ObjectCount.fromEnv({})).toBe(3);
        expect(ObjectCount.fromEnv({ WEBINY_API_OBJECT_COUNT: "5" })).toBe(5);
    });

    it.each(["0", "13", "2.5", "many"])("refuses %s", value => {
        const read = () => ObjectCount.fromEnv({ WEBINY_API_OBJECT_COUNT: value });
        expect(read).toThrow("WEBINY_API_OBJECT_COUNT");
    });
});
