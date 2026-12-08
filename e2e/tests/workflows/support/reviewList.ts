import type { App } from "e2e";
import type { Screen } from "e2e";

export type ReviewListScopeLabel =
    | "Assigned to me"
    | "Team pool"
    | "Team in review"
    | "Requested by me";

export type ReviewListStateLabel =
    | "All"
    | "In review"
    | "Failed"
    | "Approved"
    | "Rejected"
    | "Force published";

/**
 * Opens the Headless CMS Content Reviews list afresh on `scope`, searched for `title`.
 *
 * A scope change keeps the state filter, and the page opens on "In review". Pass `state` to look
 * for a review that is no longer in review.
 */
export const openReviewList = async (
    app: App,
    screen: Screen,
    scope: ReviewListScopeLabel,
    title: string,
    state?: ReviewListStateLabel
) => {
    await app.open("/cms/content-reviews");
    await screen.getByRole("radiogroup", "Whose reviews").getByRole("radio", scope).tap();
    if (state) {
        await screen.getByRole("radiogroup", "Review state").getByRole("radio", state).tap();
    }
    await screen.getByPlaceholder("Search...").fill(title);
};
