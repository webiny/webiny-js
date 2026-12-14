import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";
import type { ReviewWidgetSource } from "~/admin/review/widgetSource/abstractions.js";

/*
 * A widget source of one app for the widget tests: its row provider, and its namespaces now or
 * once the given promise resolves (an app that loads them, like CMS).
 */
export const createReviewWidgetSource = (
    rowProvider: IReviewRowProvider,
    namespaces: string[] | Promise<string[]>
): ReviewWidgetSource.Interface => {
    return {
        rowProvider,
        listNamespaces: () => {
            return Promise.resolve(namespaces);
        }
    };
};
