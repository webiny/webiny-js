import { EntryBeforeDeleteMultipleEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { AccessControl } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { ReviewTargetRemovalGuard } from "@webiny/workflows/api/features/review/ReviewTargetRemovalGuard/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

/**
 * `deleteMultiple` (permanent, up to 50 entries) is refused while any entry it would delete has an
 * in-progress review (D134, R73). Only the entries the caller may access are considered, with the
 * same check `DeleteMultipleEntriesUseCase` applies, so the error never names a review of content
 * the caller cannot see. Bound models only; the binding is looked up once, the reviews of all
 * accessible entries with one engine call (Q79).
 */
class BlockDeleteMultipleWhileInReviewImpl
    implements EntryBeforeDeleteMultipleEventHandler.Interface
{
    public constructor(
        private accessControl: AccessControl.Interface,
        private removalGuard: ReviewTargetRemovalGuard.Interface
    ) {}

    public async handle(event: EntryBeforeDeleteMultipleEventHandler.Event): Promise<void> {
        const { model, entries } = event.payload;
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        const entryIds: string[] = [];
        for (const entry of entries) {
            // oxlint-disable-next-line no-await-in-loop -- in memory: the caller's permissions are already loaded.
            if (await this.accessControl.canAccessEntry({ model, entry })) {
                entryIds.push(entry.entryId);
            }
        }

        const checked = await this.removalGuard.check({
            model: namespace,
            targetIds: entryIds,
            action: "delete"
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockDeleteMultipleWhileInReview =
    EntryBeforeDeleteMultipleEventHandler.createImplementation({
        implementation: BlockDeleteMultipleWhileInReviewImpl,
        dependencies: [AccessControl, ReviewTargetRemovalGuard]
    });
