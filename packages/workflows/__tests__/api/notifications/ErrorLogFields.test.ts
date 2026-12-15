import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { BaseError } from "@webiny/feature/api";
import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";

class CodedError extends BaseError {
    override readonly code = "Workflows/Coded" as const;

    public constructor() {
        super({ message: "secret@webiny.test is not allowed." });
    }
}

describe("ErrorLogFields.from", () => {
    it("returns the code and the name of an error that has them", () => {
        const error = Object.assign(new Error("boom"), { code: "ECONNRESET" });

        expect(ErrorLogFields.from(error)).toEqual({ errorCode: "ECONNRESET", errorName: "Error" });
    });

    it("returns the code of a BaseError subclass, and the name it reports", () => {
        expect(ErrorLogFields.from(new CodedError())).toEqual({
            errorCode: "Workflows/Coded",
            errorName: "Error"
        });
    });

    it("never returns a message", () => {
        expect(JSON.stringify(ErrorLogFields.from(new CodedError()))).not.toContain("secret@");
    });

    it("returns undefined for a code or name that is not a string", () => {
        expect(
            ErrorLogFields.from({
                code: { address: "anna@webiny.test" },
                name: ["anna@webiny.test"]
            })
        ).toEqual({ errorCode: undefined, errorName: undefined });
    });

    it("returns undefined for values that are not objects", () => {
        expect(ErrorLogFields.from("boom")).toEqual({ errorCode: undefined, errorName: undefined });
        expect(ErrorLogFields.from(null)).toEqual({ errorCode: undefined, errorName: undefined });
        expect(ErrorLogFields.from(undefined)).toEqual({
            errorCode: undefined,
            errorName: undefined
        });
    });
});
