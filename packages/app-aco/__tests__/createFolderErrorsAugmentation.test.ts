import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { expectTypeOf } from "vitest";
import { BaseError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { CreateFolderUseCase } from "~/features/folders/createFolder/abstractions.js";

interface NamingIssue {
    rule: string;
    details: string[];
}

// An error a backend extension returns, declared by an admin extension.
class FolderNamingRuleError extends BaseError<{ issues: NamingIssue[] }> {
    override readonly code = "TEST_FOLDER_NAMING_RULE" as const;

    public constructor(issues: NamingIssue[]) {
        super({ message: "The folder name breaks a naming rule.", data: { issues } });
    }
}

declare module "~/features/folders/createFolder/abstractions.js" {
    interface ICreateFolderErrors {
        testFolderNamingRule: FolderNamingRuleError;
    }
}

function failWith(error: CreateFolderUseCase.Error): Awaited<CreateFolderUseCase.Return> {
    return Result.fail(error);
}

describe("CreateFolderUseCase errors, augmented by an extension", () => {
    it("adds the extension's error to the use case's error union", () => {
        expectTypeOf<FolderNamingRuleError>().toExtend<CreateFolderUseCase.Error>();
    });

    it("narrows the extension's code to its class, with typed data", () => {
        // At runtime the API's error arrives as a GatewayError with the extension's code.
        const result = failWith(
            new GatewayError({
                code: "TEST_FOLDER_NAMING_RULE",
                message: "The folder name breaks a naming rule.",
                data: { issues: [{ rule: "lowercase", details: ["Use lowercase."] }] }
            })
        );

        expect(result.isFail()).toBe(true);
        expect(result.error.is("TEST_FOLDER_NAMING_RULE")).toBe(true);

        if (result.error.is("TEST_FOLDER_NAMING_RULE")) {
            expectTypeOf(result.error).toEqualTypeOf<FolderNamingRuleError>();
            expectTypeOf(result.error.data.issues).toEqualTypeOf<NamingIssue[]>();
            expect(result.error.data.issues[0].rule).toBe("lowercase");
        }
    });
});
