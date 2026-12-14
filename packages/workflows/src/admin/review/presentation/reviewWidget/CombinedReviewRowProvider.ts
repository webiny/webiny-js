import type { IReviewRowBinding } from "~/admin/review/presentation/reviewList/abstractions.js";
import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";

/*
 * The row provider over several apps (D1): the first app that binds a row's namespace binds the
 * row; a namespace nobody binds returns `null` (R206).
 */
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
