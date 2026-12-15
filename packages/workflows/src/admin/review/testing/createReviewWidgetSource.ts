import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";
import type { ReviewWidgetSource } from "~/admin/review/widgetSource/abstractions.js";

// A widget source of one app for the widget tests: its row provider.
export const createReviewWidgetSource = (
    rowProvider: IReviewRowProvider
): ReviewWidgetSource.Interface => {
    return { rowProvider };
};
