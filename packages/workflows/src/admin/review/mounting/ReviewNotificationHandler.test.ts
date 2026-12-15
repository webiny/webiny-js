// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { WebsocketEvent } from "@webiny/app-websockets/events/WebsocketEvent.js";
import type { IReviewContentAdapter } from "~/admin/review/content/IReviewContentAdapter.js";
import type { WorkflowsNotificationData } from "~/admin/review/notifications/abstractions.js";
import type { ReviewNotificationService } from "~/admin/review/notifications/abstractions.js";
import { ReviewNotificationHandler } from "./ReviewNotificationHandler.js";
import { WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION } from "~/shared/notifications/constants.js";

const data: WorkflowsNotificationData = {
    event: "assigned",
    reviewId: "review-1",
    stepId: "step-1",
    namespace: "cms.article",
    targetId: "entry-1",
    targetRevisionId: "entry-1#0002",
    title: "Review assigned",
    body: "Maja Kos asked you to review Spring launch"
};

const setup = () => {
    const handle = vi.fn();
    const service: ReviewNotificationService.Interface = { handle };
    const adapter: IReviewContentAdapter = {
        canHandle: namespace => namespace.startsWith("cms."),
        getContentUrl: vi.fn(ref => `/cms/content-entries/article?id=${ref.targetRevisionId}`),
        getContentTypeLabel: () => null,
        renderContentTypeIcon: () => null
    };
    const otherAdapter: IReviewContentAdapter = {
        canHandle: namespace => namespace.startsWith("wb."),
        getContentUrl: vi.fn(ref => `/wb/pages?id=${ref.targetRevisionId}`),
        getContentTypeLabel: () => null,
        renderContentTypeIcon: () => null
    };
    const handler = new ReviewNotificationHandler(service, [adapter, otherAdapter]);
    return { handle, adapter, otherAdapter, handler };
};

describe("ReviewNotificationHandler", () => {
    it("ignores an action that is not a workflows notification", async () => {
        const { handle, handler } = setup();

        await handler.handle(new WebsocketEvent({ action: "aco.folder.created", data }));

        expect(handle).not.toHaveBeenCalled();
    });

    it("ignores a malformed message without data or namespace", async () => {
        const { handle, handler } = setup();

        await handler.handle(
            new WebsocketEvent({ action: WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION })
        );
        await handler.handle(
            new WebsocketEvent({
                action: WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION,
                data: { title: "x" }
            })
        );

        expect(handle).not.toHaveBeenCalled();
    });

    it("ignores a namespace no adapter can handle", async () => {
        const { handle, handler } = setup();

        await handler.handle(
            new WebsocketEvent({
                action: WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION,
                data: { ...data, namespace: "other.page" }
            })
        );

        expect(handle).not.toHaveBeenCalled();
    });

    it("uses the adapter that handles the namespace", async () => {
        const { handle, adapter, otherAdapter, handler } = setup();
        const pageData = { ...data, namespace: "wb.page" };

        await handler.handle(
            new WebsocketEvent({ action: WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION, data: pageData })
        );

        expect(adapter.getContentUrl).not.toHaveBeenCalled();
        expect(otherAdapter.getContentUrl).toHaveBeenCalledTimes(1);
        expect(handle).toHaveBeenCalledWith({ data: pageData, url: "/wb/pages?id=entry-1#0002" });
    });

    it("passes a matching message to the service with the adapter's URL", async () => {
        const { handle, adapter, handler } = setup();

        await handler.handle(
            new WebsocketEvent({ action: WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION, data })
        );

        expect(adapter.getContentUrl).toHaveBeenCalledWith({
            namespace: "cms.article",
            targetId: "entry-1",
            targetRevisionId: "entry-1#0002",
            contentTypeId: null
        });
        expect(handle).toHaveBeenCalledTimes(1);
        expect(handle).toHaveBeenCalledWith({
            data,
            url: "/cms/content-entries/article?id=entry-1#0002"
        });
    });

    it("passes the server's link kind and label on to the service untouched", async () => {
        const { handle, handler } = setup();
        const withLink = { ...data, link: "reviewDetails", linkLabel: "View review details" };

        await handler.handle(
            new WebsocketEvent({ action: WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION, data: withLink })
        );

        expect(handle).toHaveBeenCalledWith({
            data: withLink,
            url: "/cms/content-entries/article?id=entry-1#0002"
        });
    });

    it("does not throw when the service throws", async () => {
        const { handle, handler } = setup();
        handle.mockImplementation(() => {
            throw new Error("toast failed");
        });
        const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

        await expect(
            handler.handle(
                new WebsocketEvent({ action: WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION, data })
            )
        ).resolves.toBeUndefined();

        expect(error).toHaveBeenCalledTimes(1);
        error.mockRestore();
    });
});
