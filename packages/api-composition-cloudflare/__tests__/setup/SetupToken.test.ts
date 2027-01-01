import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SetupToken } from "~/setup/SetupToken.js";

const requestWith = (authorization?: string): Request => {
    const headers = new Headers();
    if (authorization) {
        headers.set("authorization", authorization);
    }
    return new Request("https://setup.example.com/database", { headers });
};

describe("SetupToken", () => {
    it("allows only its own token", () => {
        const token = SetupToken.fromEnv({ WEBINY_SETUP_TOKEN: "secret" });
        expect(token.allows(requestWith("Bearer secret"))).toBe(true);
        expect(token.allows(requestWith("Bearer secre"))).toBe(false);
        expect(token.allows(requestWith("secret"))).toBe(false);
        expect(token.allows(requestWith())).toBe(false);
    });

    it("allows nobody when none is set", () => {
        const token = SetupToken.fromEnv({});
        expect(token.allows(requestWith("Bearer "))).toBe(false);
        expect(token.allows(requestWith("Bearer undefined"))).toBe(false);
        expect(token.allows(requestWith())).toBe(false);
    });
});
