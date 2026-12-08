import { createAbstraction } from "@webiny/feature/admin";
import type { IReviewRowProvider } from "~/review/presentation/reviewList/abstractions.js";

/*
 * What one app gives the shared dashboard widgets (D1): the row binding of its namespaces and the
 * namespaces the widgets follow for live updates. Registered once per app (multiple); the widgets
 * read every registration. An app whose namespaces load (CMS models) resolves `listNamespaces`
 * once they are loaded, so the widgets start following them late; a failed load resolves with
 * none and never rejects.
 */
export interface IReviewWidgetSource {
    readonly rowProvider: IReviewRowProvider;
    listNamespaces(): Promise<string[]>;
}

export const ReviewWidgetSource = createAbstraction<IReviewWidgetSource>(
    "Workflows/ReviewWidgetSource"
);

export namespace ReviewWidgetSource {
    export type Interface = IReviewWidgetSource;
}
