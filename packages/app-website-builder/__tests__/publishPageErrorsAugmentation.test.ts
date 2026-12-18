import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { expectTypeOf } from "vitest";
import { BaseError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { PublishPageUseCase } from "~/features/pages/publishPage/abstractions.js";

interface PublishIssue {
    validatorId: string;
    code: string;
    title: string;
    message: string;
    details: string[];
    context: Record<string, unknown>;
}

// An error a backend extension returns, declared by an admin extension.
class PublishValidationFailedError extends BaseError<{ issues: PublishIssue[] }> {
    override readonly code = "PUBLISH_VALIDATION_FAILED" as const;

    public constructor(issues: PublishIssue[]) {
        super({ message: "Publish validation failed.", data: { issues } });
    }
}

declare module "~/features/pages/publishPage/abstractions.js" {
    interface IPublishPageErrors {
        publishValidation: PublishValidationFailedError;
    }
}

function failWith(error: PublishPageUseCase.Error): Awaited<PublishPageUseCase.Return> {
    return Result.fail(error);
}

describe("PublishPageUseCase errors, augmented by an extension", () => {
    it("adds the extension's error to the use case's error union", () => {
        expectTypeOf<PublishValidationFailedError>().toExtend<PublishPageUseCase.Error>();
    });

    it("narrows the extension's code to its class, with typed issues", () => {
        // At runtime the gateway throws a GatewayError with the extension's code, and the repository
        // returns it wrapped in a DomainError that keeps the code and data.
        const result = failWith(
            DomainError.from(
                new GatewayError({
                    code: "PUBLISH_VALIDATION_FAILED",
                    message: "Publish validation failed.",
                    data: {
                        issues: [
                            {
                                validatorId: "forthQuote",
                                code: "FORTH_QUOTE_NOT_READY",
                                title: "Forth Quote",
                                message: "Forth Quote is not ready to publish.",
                                details: ["Please select a Plan."],
                                context: {}
                            }
                        ]
                    }
                })
            )
        );

        expect(result.isFail()).toBe(true);
        expect(result.error.is("PUBLISH_VALIDATION_FAILED")).toBe(true);

        if (result.error.is("PUBLISH_VALIDATION_FAILED")) {
            expectTypeOf(result.error).toEqualTypeOf<PublishValidationFailedError>();
            expectTypeOf(result.error.data.issues).toEqualTypeOf<PublishIssue[]>();
            expect(result.error.data.issues[0].details).toEqual(["Please select a Plan."]);
        }
    });
});
