import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WcpEnvironment } from "~/WcpEnvironment.js";

describe("WcpEnvironment", () => {
    it("is production when the slug is production", () => {
        const environment = WcpEnvironment.fromId("production#6xkarwgfha");

        expect(environment?.slug).toBe("production");
        expect(environment?.isProduction()).toBe(true);
        expect(environment?.toDto()).toEqual({ id: "production#6xkarwgfha" });
    });

    it("is production when the ID has no unique part", () => {
        expect(WcpEnvironment.fromId("production")?.isProduction()).toBe(true);
    });

    it.each(["dev#atfnvduid5", "development#6xkarwgfha", "staging#t0tre3vhhc"])(
        "is not production for %s",
        id => {
            expect(WcpEnvironment.fromId(id)?.isProduction()).toBe(false);
        }
    );

    it("is not production when only a later part says production", () => {
        expect(WcpEnvironment.fromId("dev#production")?.isProduction()).toBe(false);
    });

    it.each([undefined, null, "", "   "])("returns null for the ID %j", id => {
        expect(WcpEnvironment.fromId(id)).toBeNull();
    });

    it("reads a DTO", () => {
        expect(WcpEnvironment.fromDto({ id: "dev#atfnvduid5" })?.isProduction()).toBe(false);
        expect(WcpEnvironment.fromDto({ id: 5 })).toBeNull();
        expect(WcpEnvironment.fromDto("dev#atfnvduid5")).toBeNull();
        expect(WcpEnvironment.fromDto(null)).toBeNull();
    });
});
