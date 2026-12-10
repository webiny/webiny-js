import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { expectTypeOf } from "vitest";
import { BaseError } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GatewayError } from "../GatewayError.js";

class FolderNotFoundError extends BaseError<{ folder: { id: string } }> {
    override readonly code = "Aco/Folder/NotFound" as const;

    public constructor(id: string) {
        super({ message: "Folder not found!", data: { folder: { id } } });
    }
}

interface PublishIssue {
    validatorId: string;
    details: string[];
}

class PublishValidationFailedError extends BaseError<{ issues: PublishIssue[] }> {
    override readonly code = "PUBLISH_VALIDATION_FAILED" as const;

    public constructor(issues: PublishIssue[]) {
        super({ message: "Publish validation failed.", data: { issues } });
    }
}

// A use case's error union after phases 16–21: domain classes plus the generic DomainError.
type FolderError = FolderNotFoundError | DomainError;

type AugmentedError = FolderError | PublishValidationFailedError;

// Returns the value typed as the whole union, so the assignment doesn't narrow it.
function asFolderError(error: FolderError): FolderError {
    return error;
}

function asAugmentedError(error: AugmentedError): AugmentedError {
    return error;
}

describe("DomainError.from", () => {
    it("returns a DomainError unchanged", () => {
        const error = new DomainError({ code: "Aco/Folder/NotEmpty", message: "Not empty." });

        expect(DomainError.from(error)).toBe(error);
    });

    it("keeps a GatewayError's code, message and data, with the GatewayError as reason", () => {
        const data = { issues: [{ validatorId: "forthQuote", details: ["Select a Plan."] }] };
        const gatewayError = new GatewayError({
            code: "PUBLISH_VALIDATION_FAILED",
            message: "Publish validation failed.",
            data
        });

        const error = DomainError.from(gatewayError);

        expect(error).toBeInstanceOf(DomainError);
        expect(error).toBeInstanceOf(BaseError);
        expect(error).not.toBeInstanceOf(GatewayError);
        expect(error.code).toBe("PUBLISH_VALIDATION_FAILED");
        expect(error.message).toBe("Publish validation failed.");
        expect(error.data).toBe(data);
        expect(error.reason).toBe(gatewayError);
        expect(error.is("PUBLISH_VALIDATION_FAILED")).toBe(true);
    });

    it("keeps a gateway's default code", () => {
        const error = DomainError.from(new GatewayError({ message: "Something broke." }));

        expect(error.code).toBe(DomainError.DEFAULT_CODE);
        expect(GatewayError.DEFAULT_CODE).toBe(DomainError.DEFAULT_CODE);
        expect(DomainError.DEFAULT_CODE).toBe("Core/Error/Unknown");
    });

    it("keeps data that is a list", () => {
        const invalid = [{ fieldId: "slug", error: "Value must be unique." }];
        const error = DomainError.from(
            new GatewayError({
                code: "Cms/Entry/ValidationError",
                message: "Validation failed.",
                data: invalid as any
            })
        );

        expect(error.data).toBe(invalid);
    });

    it("gives a plain Error the default code and its message, with the Error as reason", () => {
        const thrown = new Error("Network down");

        const error = DomainError.from(thrown);

        expect(error.code).toBe(DomainError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
        expect(error.data).toBeUndefined();
        expect(error.reason).toBe(thrown);
    });

    it("gives a non-object the default code and the value as message", () => {
        const error = DomainError.from("Timed out");

        expect(error.code).toBe(DomainError.DEFAULT_CODE);
        expect(error.message).toBe("Timed out");
        expect(error.reason).toBe("Timed out");
    });

    it("gives an empty value the default message", () => {
        const error = DomainError.from(undefined);

        expect(error.code).toBe(DomainError.DEFAULT_CODE);
        expect(error.message).toBe("The operation failed.");
        expect(error.reason).toBeUndefined();
    });

    it("keeps a thrown object's own code, message and data", () => {
        const thrown = { code: "Some/Thing/Failed", message: "Failed.", data: { id: "1" } };

        const error = DomainError.from(thrown);

        expect(error.code).toBe("Some/Thing/Failed");
        expect(error.message).toBe("Failed.");
        expect(error.data).toEqual({ id: "1" });
        expect(error.reason).toBe(thrown);
    });
});

describe("BaseError.is with DomainError as the any-code member", () => {
    it("narrows a known code to its class, with typed data", () => {
        const error = asFolderError(new FolderNotFoundError("folder-1"));

        if (error.is("Aco/Folder/NotFound")) {
            expectTypeOf(error).toEqualTypeOf<FolderNotFoundError>();
            expect(error.data.folder.id).toBe("folder-1");
        } else {
            throw new Error("Expected the NotFound error.");
        }
    });

    it("matches a DomainError with a known code (an error the API sent)", () => {
        const error = asFolderError(
            DomainError.from(
                new GatewayError({
                    code: "Aco/Folder/NotFound",
                    message: "Gone.",
                    data: { folder: { id: "folder-2" } }
                })
            )
        );

        expect(error.is("Aco/Folder/NotFound")).toBe(true);
        if (error.is("Aco/Folder/NotFound")) {
            expect(error.data.folder.id).toBe("folder-2");
        }
    });

    it("accepts an unknown code and narrows to DomainError with that literal code", () => {
        const error = asFolderError(
            new DomainError({
                code: "PUBLISH_VALIDATION_FAILED",
                message: "Publish validation failed.",
                data: { issues: [] }
            })
        );

        expect(error.is("PUBLISH_VALIDATION_FAILED")).toBe(true);
        if (error.is("PUBLISH_VALIDATION_FAILED")) {
            expectTypeOf(error.code).toEqualTypeOf<"PUBLISH_VALIDATION_FAILED">();
            expectTypeOf(error).toExtend<DomainError>();
            expect(error.data).toEqual({ issues: [] });
        }
    });

    it("narrows a code added to the union (as module augmentation does) to the added class", () => {
        const error = asAugmentedError(
            new PublishValidationFailedError([
                { validatorId: "forthQuote", details: ["Please select a Plan."] }
            ])
        );

        if (error.is("PUBLISH_VALIDATION_FAILED")) {
            expectTypeOf(error).toEqualTypeOf<PublishValidationFailedError>();
            expectTypeOf(error.data.issues).toEqualTypeOf<PublishIssue[]>();
            expect(error.data.issues[0].validatorId).toBe("forthQuote");
        }
    });

    it("doesn't accept a GatewayError where a use case's error is expected", () => {
        expectTypeOf<GatewayError>().not.toExtend<FolderError>();
    });
});
