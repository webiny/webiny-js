import { generateAlphaNumericLowerCaseId } from "@webiny/utils";

/**
 * Shared by every record one operation produces, so a reader sees that thirty deletions were one
 * bulk action rather than thirty.
 */
export class CorrelationId {
    private static readonly LENGTH = 12;

    static generate(): string {
        return generateAlphaNumericLowerCaseId(CorrelationId.LENGTH);
    }
}
