// @vitest-environment jsdom
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { WebsocketEvent } from "@webiny/app-websockets/events/WebsocketEvent.js";
import { WebsocketEventHandler } from "@webiny/app-websockets/events/abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import { AppReviewRowProvider } from "@webiny/workflows/admin/review/mounting/AppReviewRowProvider.js";
import { ReviewNotificationHandler } from "@webiny/workflows/admin/review/mounting/ReviewNotificationHandler.js";
import { ReviewNotificationService } from "@webiny/workflows/admin/review/notifications/abstractions.js";
import { ReviewActivity } from "@webiny/workflows/admin/review/activity/abstractions.js";
import { ReviewChangeMessageHandler } from "@webiny/workflows/admin/review/mounting/ReviewChangeMessageHandler.js";
import { CmsReviewFeature } from "./feature.js";
import { CmsReviewRowProvider } from "./CmsReviewRowProvider/abstractions.js";
import { WORKFLOWS_REVIEW_CHANGED_WEBSOCKET_ACTION } from "@webiny/workflows/shared/notifications/constants.js";
import { WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION } from "@webiny/workflows/shared/notifications/constants.js";

const handle = vi.fn();
const notify = vi.fn();

// The leaf dependencies of Task 11's gateway and adapter (the `MainGraphQLClient` and `ModelsCache`
// registrations its feature test also makes; here `ModelsCache` is a stub because only the handler
// is under test) and the shared services the handlers report to. The shared handlers are
// registered once by the workflows engine, outside the app feature.
const createContainer = (): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: vi.fn()
    } as unknown as MainGraphQLClient.Interface);
    container.registerInstance(ModelsCache, {
        getItem: () => undefined,
        getItems: () => [],
        hasItems: () => true
    } as unknown as ModelsCache.Interface);
    container.registerInstance(ReviewNotificationService, { handle });
    container.registerInstance(ReviewActivity, {
        subscribe: vi.fn(),
        subscribeAll: vi.fn(),
        notify
    });
    container.register(ReviewNotificationHandler);
    container.register(ReviewChangeMessageHandler);
    return container;
};

const message = (namespace: string) => {
    return new WebsocketEvent({
        action: WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION,
        data: {
            event: "assigned",
            reviewId: "review-1",
            stepId: "step-1",
            namespace,
            targetId: "entry-1",
            targetRevisionId: "entry-1#0001",
            title: "Review assigned",
            body: "Maja Kos asked you to review Spring launch"
        }
    });
};

const changeMessage = (namespace: string) => {
    return new WebsocketEvent({
        action: WORKFLOWS_REVIEW_CHANGED_WEBSOCKET_ACTION,
        data: {
            kind: "stepStarted",
            reviewId: "review-1",
            stepId: "step-1",
            namespace,
            targetId: "entry-1",
            targetRevisionId: "entry-1#0001"
        }
    });
};

describe("CmsReviewFeature Content Reviews registrations", () => {
    beforeEach(() => {
        handle.mockReset();
        notify.mockReset();
    });

    it("registers a row provider that binds only cms namespaces", () => {
        const container = createContainer();
        CmsReviewFeature.register(container);

        const provider = container.resolve(CmsReviewRowProvider);

        expect(provider).toBeInstanceOf(AppReviewRowProvider);
        expect(provider.getBinding("cms.article")).not.toBeNull();
        expect(provider.getBinding("wb.page")).toBeNull();
    });

    it("hands out the same provider as the feature export", () => {
        const container = createContainer();
        CmsReviewFeature.register(container);

        const { rowProvider } = CmsReviewFeature.resolve(container);

        expect(rowProvider).toBe(container.resolve(CmsReviewRowProvider));
    });

    it("registers a notification handler that handles cms messages and ignores wb messages (R223)", async () => {
        const container = createContainer();
        CmsReviewFeature.register(container);

        const handlers = container.resolveAll(WebsocketEventHandler);
        const own = handlers.filter(handler => handler instanceof ReviewNotificationHandler);
        expect(own).toHaveLength(1);

        await own[0].handle(message("cms.article"));
        expect(handle).toHaveBeenCalledTimes(1);
        expect(handle.mock.calls[0][0].data.namespace).toBe("cms.article");
        expect(handle.mock.calls[0][0].url).toContain("/cms/content-entries/article");

        await own[0].handle(message("wb.page"));
        expect(handle).toHaveBeenCalledTimes(1);
    });

    it("registers a change message handler that signals cms frames and ignores wb frames (R260)", async () => {
        const container = createContainer();
        CmsReviewFeature.register(container);

        const handlers = container.resolveAll(WebsocketEventHandler);
        const own = handlers.filter(handler => handler instanceof ReviewChangeMessageHandler);
        expect(own).toHaveLength(1);

        await own[0].handle(changeMessage("cms.article"));
        expect(notify).toHaveBeenCalledTimes(1);
        expect(notify).toHaveBeenCalledWith({
            namespace: "cms.article",
            source: "remote",
            reviewId: "review-1",
            targetRevisionId: "entry-1#0001"
        });

        await own[0].handle(changeMessage("wb.page"));
        expect(notify).toHaveBeenCalledTimes(1);
    });

    it("shows no toast for a change message and signals nothing for a notification (R253)", async () => {
        const container = createContainer();
        CmsReviewFeature.register(container);

        const handlers = container.resolveAll(WebsocketEventHandler);
        const changeHandler = handlers.find(
            handler => handler instanceof ReviewChangeMessageHandler
        );
        const notificationHandler = handlers.find(handler => {
            return handler instanceof ReviewNotificationHandler;
        });
        if (!changeHandler || !notificationHandler) {
            throw new Error("Both handlers must be registered.");
        }

        await changeHandler.handle(changeMessage("cms.article"));
        expect(handle).not.toHaveBeenCalled();

        await notificationHandler.handle(changeMessage("cms.article"));
        await changeHandler.handle(message("cms.article"));
        expect(handle).not.toHaveBeenCalled();
        expect(notify).toHaveBeenCalledTimes(1);
    });
});
