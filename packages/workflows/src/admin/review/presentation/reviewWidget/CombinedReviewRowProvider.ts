import type { IReviewRowBinding } from "~/admin/review/presentation/reviewList/abstractions.js";
import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";

export class CombinedReviewRowProvider implements IReviewRowProvider {
    constructor(private providers: IReviewRowProvider[]) {}

    getBinding(namespace: string): IReviewRowBinding | null {
        for (const provider of this.providers) {
            const binding = provider.getBinding(namespace);
            if (binding) {
                return binding;
            }
        }
        return null;
    }
}
