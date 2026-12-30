import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { IdentifierAlert } from "./IdentifierAlert.js";

describe("IdentifierAlert", () => {
    it("shows the write's error first", () => {
        const alert = IdentifierAlert.from("Boom", { kind: "error", message: "Check failed" });
        expect(alert.message).toBe("Boom");
    });

    it("shows the failed check's message without an error", () => {
        const alert = IdentifierAlert.from(null, { kind: "error", message: "Check failed" });
        expect(alert.message).toBe("Check failed");
    });

    it("shows nothing without an error or a failed check", () => {
        const taken = IdentifierAlert.from(null, { kind: "taken", takenByTitle: "Main" });
        expect(taken.message).toBeNull();
        const available = IdentifierAlert.from(null, { kind: "available" });
        expect(available.message).toBeNull();
    });
});
