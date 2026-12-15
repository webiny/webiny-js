import { createAbstraction } from "@webiny/feature/admin";
import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";

/*
 * What one app gives the shared dashboard widgets (D1): the row binding of its namespaces.
 * Registered once per app (multiple); the widgets read every registration.
 */
export interface IReviewWidgetSource {
    readonly rowProvider: IReviewRowProvider;
}

export const ReviewWidgetSource = createAbstraction<IReviewWidgetSource>(
    "Workflows/ReviewWidgetSource"
);

export namespace ReviewWidgetSource {
    export type Interface = IReviewWidgetSource;
}
