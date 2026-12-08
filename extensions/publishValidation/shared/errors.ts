/**
 * The contract between the API and the Admin for a rejected publish: the error `code` and the
 * shape of its `data`. Each side declares its own error class with this code (`api/domain/errors.ts`,
 * `admin/domain/errors.ts`).
 */
export const PUBLISH_VALIDATION_FAILED = "PUBLISH_VALIDATION_FAILED" as const;

/** One reason a page can't be published. A single rejected publish carries every issue found. */
export interface PublishIssue {
    validatorId: string;
    code: string;
    title: string;
    message: string;
    details: string[];
    context: Record<string, unknown>;
}

/** What the API puts in the error's `data`, and what the Admin reads back. */
export interface PublishValidationFailedData {
    issues: PublishIssue[];
}
