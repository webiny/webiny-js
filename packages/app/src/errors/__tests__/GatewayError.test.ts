import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { expectTypeOf } from "vitest";
import { BaseError } from "@webiny/feature/admin";
import { GatewayError } from "../GatewayError.js";
import { GatewayError as ExportedGatewayError } from "../index.js";

class FolderNotFoundError extends BaseError<{ folder: { id: string } }> {
    override readonly code = "Aco/Folder/NotFound" as const;

    public constructor(id: string) {
        super({ message: "Folder not found!", data: { folder: { id } } });
    }
}

class FolderValidationError extends BaseError<{ invalidFields: Record<string, string> }> {
    override readonly code = "Aco/Folder/ValidationError" as const;

    public constructor(invalidFields: Record<string, string>) {
        super({ message: "Validation failed.", data: { invalidFields } });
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

type FolderError = FolderNotFoundError | FolderValidationError | GatewayError;

type AugmentedError = FolderError | PublishValidationFailedError;

// Returns the value typed as the whole union, so the assignment doesn't narrow it.
function asFolderError(error: FolderError): FolderError {
    return error;
}

function asAugmentedError(error: AugmentedError): AugmentedError {
    return error;
}

describe("GatewayError", () => {
    it("keeps the source's code, message and data", () => {
        const data = { folder: { id: "folder-1" } };
        const error = new GatewayError({ code: "Aco/Folder/NotFound", message: "Gone.", data });

        expect(error).toBeInstanceOf(BaseError);
        expect(error.code).toBe("Aco/Folder/NotFound");
        expect(error.message).toBe("Gone.");
        expect(error.data).toBe(data);
        expect(ExportedGatewayError).toBe(GatewayError);
    });

    it("uses the default code when the source gave none", () => {
        const error = new GatewayError({ message: "Something broke.", code: null, data: null });

        expect(error.code).toBe("Core/Error/Unknown");
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.data).toBeUndefined();
    });
});

describe("BaseError.is", () => {
    it("matches a GatewayError by code", () => {
        const error = asFolderError(
            new GatewayError({
                code: "Aco/Folder/NotFound",
                message: "Gone.",
                data: { folder: { id: "folder-1" } }
            })
        );

        expect(error.is("Aco/Folder/NotFound")).toBe(true);
        expect(error.is("Aco/Folder/ValidationError")).toBe(false);
    });

    it("matches an error the admin raised itself by code", () => {
        const error = asFolderError(new FolderNotFoundError("folder-1"));

        expect(error.is("Aco/Folder/NotFound")).toBe(true);
        expect(error.is("Aco/Folder/ValidationError")).toBe(false);
        expect(error.is("SOMETHING_ELSE")).toBe(false);
    });

    it("narrows a known code to its class, with typed data", () => {
        const error = asFolderError(new FolderNotFoundError("folder-1"));

        if (error.is("Aco/Folder/NotFound")) {
            expectTypeOf(error).toEqualTypeOf<FolderNotFoundError>();
            expectTypeOf(error.data.folder.id).toEqualTypeOf<string>();
            expect(error.data.folder.id).toBe("folder-1");
        }

        const validation = asFolderError(new FolderValidationError({ title: "Required." }));
        if (validation.is("Aco/Folder/ValidationError")) {
            expectTypeOf(validation.data.invalidFields).toEqualTypeOf<Record<string, string>>();
            expect(validation.data.invalidFields.title).toBe("Required.");
        }
    });

    it("accepts an unknown code and narrows to GatewayError with that literal code", () => {
        const error = asFolderError(
            new GatewayError({
                code: "PUBLISH_VALIDATION_FAILED",
                message: "Publish validation failed.",
                data: { issues: [] }
            })
        );

        if (error.is("PUBLISH_VALIDATION_FAILED")) {
            expectTypeOf(error.code).toEqualTypeOf<"PUBLISH_VALIDATION_FAILED">();
            expectTypeOf(error).toExtend<GatewayError>();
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

    it("removes the matched class in the else branch", () => {
        const error = asFolderError(new FolderValidationError({ title: "Required." }));

        if (!error.is("Aco/Folder/NotFound")) {
            expectTypeOf(error).toEqualTypeOf<FolderValidationError | GatewayError>();
        }
    });
});
