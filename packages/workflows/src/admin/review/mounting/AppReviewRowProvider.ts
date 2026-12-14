import type { IReviewContentAdapter } from "~/admin/review/content/IReviewContentAdapter.js";
import type { IReviewRowBinding } from "~/admin/review/presentation/reviewList/abstractions.js";
import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";

/*
 * Binds the shared list to one app: its content adapter. Exported as a plain class on purpose;
 * each app subclasses it in its own file and binds the subclass with `createImplementation`, so
 * two apps never share one class's metadata (R237).
 */
export class AppReviewRowProvider implements IReviewRowProvider {
    private readonly binding: IReviewRowBinding;

    constructor(private adapter: IReviewContentAdapter) {
        this.binding = {
            getContentUrl: ref => this.adapter.getContentUrl(ref),
            getContentTypeLabel: contentTypeId => this.adapter.getContentTypeLabel(contentTypeId),
            renderContentTypeIcon: contentTypeId =>
                this.adapter.renderContentTypeIcon(contentTypeId)
        };
    }

    getBinding(namespace: string): IReviewRowBinding | null {
        if (!this.adapter.canHandle(namespace)) {
            return null;
        }
        return this.binding;
    }
}
