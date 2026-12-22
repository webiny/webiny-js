import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";
import type { ReviewWidgetSource } from "~/admin/review/widgetSource/abstractions.js";

export const createReviewWidgetSource = (
    rowProvider: IReviewRowProvider
): ReviewWidgetSource.Interface => {
    return { rowProvider };
};
