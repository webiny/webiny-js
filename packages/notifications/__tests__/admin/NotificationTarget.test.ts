// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { NotificationTarget } from "~/admin/presentation/notifications/NotificationTarget.js";

describe("NotificationTarget", () => {
    it("opens a CMS entry from <modelId>:<entryId>", () => {
        const target = NotificationTarget.fromLink({ app: "cms", contentId: "article:entry-1" });

        expect(target?.routeName).toBe("Cms/ContentEntries/List");
        expect(target?.params).toEqual({ modelId: "article", id: "entry-1" });
    });

    it("carries the comment thread and field of a CMS link", () => {
        const target = NotificationTarget.fromLink({
            app: "cms",
            contentId: "article:entry-1",
            threadId: "thread-1",
            locator: "title"
        });

        expect(target?.params).toEqual({
            modelId: "article",
            id: "entry-1",
            commentThread: "thread-1",
            commentField: "title"
        });
    });

    it("opens a Website Builder page by its revision id", () => {
        const target = NotificationTarget.fromLink({ app: "wb", contentId: "page-1#0002" });

        expect(target?.routeName).toBe("WebsiteBuilder/Pages/Editor");
        expect(target?.params).toEqual({ id: "page-1#0002" });
    });

    it("does not navigate for a Website Builder link with a bare page id", () => {
        expect(NotificationTarget.fromLink({ app: "wb", contentId: "page-1" })).toBeNull();
    });

    it("does not navigate for an unknown app or a missing link", () => {
        expect(NotificationTarget.fromLink({ app: "other", contentId: "x" })).toBeNull();
        expect(NotificationTarget.fromLink(null)).toBeNull();
    });
});
