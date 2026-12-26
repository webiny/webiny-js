import { createAbstraction } from "@webiny/feature/admin";
import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";

export interface IReviewWidgetSource {
    readonly rowProvider: IReviewRowProvider;
}

export const ReviewWidgetSource = createAbstraction<IReviewWidgetSource>(
    "Workflows/ReviewWidgetSource"
);

export namespace ReviewWidgetSource {
    export type Interface = IReviewWidgetSource;
}
