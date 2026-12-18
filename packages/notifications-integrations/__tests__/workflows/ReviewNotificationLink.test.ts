import { describe, expect, it } from "vitest";
import { ReviewNotificationLink } from "~/api/workflows/ReviewNotificationLink.js";

const review = { targetId: "target-1", targetRevisionId: "target-1#0002" };

describe("ReviewNotificationLink", () => {
    it("links a CMS entry as <modelId>:<entryId>, which the inbox opens", () => {
        const link = ReviewNotificationLink.from({ app: "cms", modelId: "article" }, review);

        expect(link).toMatchObject({ app: "cms", contentId: "article:target-1" });
    });

    it("links a Website Builder page by its revision id", () => {
        const link = ReviewNotificationLink.from({ app: "wb", modelId: "wbyWbPage" }, review);

        expect(link).toMatchObject({ app: "wb", contentId: "target-1#0002" });
    });

    it("links another app's content by its app and bare target id", () => {
        const link = ReviewNotificationLink.from({ app: "other", modelId: "thing" }, review);

        expect(link).toMatchObject({ app: "other", contentId: "target-1" });
    });

    it("gives no link for a model no app knows", () => {
        expect(ReviewNotificationLink.from(null, review)).toBeNull();
    });
});
