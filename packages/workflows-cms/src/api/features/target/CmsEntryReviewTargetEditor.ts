import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { getEntryTitle } from "@webiny/api-headless-cms/utils/getEntryTitle.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { ReviewTargetEditor } from "@webiny/workflows/api/features/review/ReviewTargetEditor/index.js";
import type { ReviewTargetContent } from "@webiny/workflows/api/features/review/ReviewTargetEditor/abstractions.js";
import type { ReviewTargetEditorField } from "@webiny/workflows/api/features/review/ReviewTargetEditor/abstractions.js";
import type { ReviewTargetEditorReadParams } from "@webiny/workflows/api/features/review/ReviewTargetEditor/abstractions.js";
import type { ReviewTargetEditorUpdateParams } from "@webiny/workflows/api/features/review/ReviewTargetEditor/abstractions.js";
import type { ReviewTargetEditorUpdateResult } from "@webiny/workflows/api/features/review/ReviewTargetEditor/abstractions.js";
import { ReviewTargetEditorError } from "@webiny/workflows/api/domain/review/errors.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { CmsEntryTargetReader } from "./CmsEntryTargetReader/index.js";
import { CmsEntryEditorFields } from "./CmsEntryEditorFields.js";
import { PersistenceError } from "@webiny/workflows/api/domain/PersistenceError.js";

class CmsEntryReviewTargetEditorImpl implements ReviewTargetEditor.Interface {
    public constructor(
        private targets: CmsEntryTargetReader.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public canEdit(model: string): boolean {
        return CmsNamespace.parse(model) !== null;
    }

    public async read(
        params: ReviewTargetEditorReadParams
    ): Promise<Result<ReviewTargetContent, ReviewTargetEditorError>> {
        try {
            const target = await this.targets.read({
                model: params.model,
                targetRevisionId: params.targetRevisionId
            });
            if (!target || target.entry.entryId !== params.targetId) {
                return Result.fail(new ReviewTargetEditorError("The target was not found."));
            }

            return Result.ok({
                title: getEntryTitle(target.model, target.entry),
                fields: CmsEntryEditorFields.from(target.model, target.entry.values).list()
            });
        } catch (error) {
            this.logger.error(
                { err: error, model: params.model, targetId: params.targetId },
                "Could not read the target for the AI editor."
            );
            return Result.fail(new ReviewTargetEditorError("The target could not be read."));
        }
    }

    public async update(
        params: ReviewTargetEditorUpdateParams
    ): Promise<Result<ReviewTargetEditorUpdateResult, ReviewTargetEditorError>> {
        const paths = Object.keys(params.values);
        if (paths.length === 0) {
            return Result.fail(new ReviewTargetEditorError("No fields were given."));
        }

        let target: CmsEntryTargetReader.Target;
        let patch: Record<string, unknown>;
        try {
            const read = await this.targets.read({
                model: params.model,
                targetRevisionId: params.targetRevisionId
            });
            if (!read || read.entry.entryId !== params.targetId) {
                return Result.fail(new ReviewTargetEditorError("The target was not found."));
            }
            target = read;

            const fields = new Map<string, ReviewTargetEditorField>();
            for (const field of CmsEntryEditorFields.from(
                target.model,
                target.entry.values
            ).list()) {
                fields.set(field.path, field);
            }
            const problems: string[] = [];
            for (const path of paths) {
                const field = fields.get(path);
                if (!field) {
                    problems.push(`Unknown field "${path}". Use the paths returned by readTarget.`);
                } else if (!field.writable) {
                    problems.push(`The field "${path}" is read-only.`);
                } else if (!CmsEntryEditorFields.isValue(field.type, params.values[path])) {
                    problems.push(
                        `The field "${path}" expects ${CmsEntryEditorFields.describe(field.type)}.`
                    );
                }
            }
            if (problems.length > 0) {
                return Result.fail(new ReviewTargetEditorError(problems.join(" ")));
            }

            patch = CmsEntryEditorFields.toValuesPatch(target.entry.values, params.values);
        } catch (error) {
            this.logger.error(
                { err: error, model: params.model, targetId: params.targetId },
                "Could not read the target for the AI editor."
            );
            return Result.fail(new ReviewTargetEditorError("The target could not be read."));
        }

        try {
            const result = await this.updateEntry.execute(target.model, params.targetRevisionId, {
                values: patch
            });
            if (result.isFail()) {
                if (result.error.code === "Cms/Entry/ValidationError") {
                    const invalid: string[] = [];
                    for (const item of result.error.data ?? []) {
                        const itemPath: string[] = [...item.parents, item.fieldId];
                        const safe = CmsEntryEditorFields.safeValidationMessage(
                            target.model,
                            itemPath,
                            item.error
                        );
                        if (safe === null) {
                            this.logger.error(
                                {
                                    err: PersistenceError.sourceOf(item.error),
                                    model: params.model,
                                    targetId: params.targetId,
                                    path: itemPath.join(".")
                                },
                                "A field validator failed while the AI editor updated the target."
                            );
                        }
                        invalid.push(
                            `${itemPath.join(".")}: ${safe ?? CmsEntryEditorFields.GENERIC_VALIDATION_MESSAGE}`
                        );
                    }
                    let message = "Validation failed.";
                    if (invalid.length > 0) {
                        message = `Validation failed: ${invalid.join(" ")}`;
                    }
                    return Result.fail(new ReviewTargetEditorError(message));
                }
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(result.error),
                        model: params.model,
                        targetId: params.targetId
                    },
                    "Could not update the target from the AI editor."
                );
                return Result.fail(new ReviewTargetEditorError("The target could not be updated."));
            }
        } catch (error) {
            this.logger.error(
                { err: error, model: params.model, targetId: params.targetId },
                "Could not update the target from the AI editor."
            );
            return Result.fail(new ReviewTargetEditorError("The target could not be updated."));
        }

        return Result.ok({ applied: paths });
    }
}

export const CmsEntryReviewTargetEditor = ReviewTargetEditor.createImplementation({
    implementation: CmsEntryReviewTargetEditorImpl,
    dependencies: [CmsEntryTargetReader, UpdateEntryUseCase, Logger]
});
