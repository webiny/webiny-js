import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { NotificationsFeature } from "~/admin/features/feature.js";
import { ListNotificationsUseCase } from "~/admin/features/listNotifications/abstractions.js";
import { GetNotificationCountsUseCase } from "~/admin/features/getNotificationCounts/abstractions.js";
import { MarkNotificationReadUseCase } from "~/admin/features/markNotificationRead/abstractions.js";
import { MarkAllNotificationsReadUseCase } from "~/admin/features/markAllNotificationsRead/abstractions.js";
import { ArchiveNotificationUseCase } from "~/admin/features/archiveNotification/abstractions.js";
import { UnarchiveNotificationUseCase } from "~/admin/features/unarchiveNotification/abstractions.js";
import { NotificationsPresenterFeature } from "~/admin/presentation/notifications/feature.js";
import { NotificationsPresenter } from "~/admin/presentation/notifications/abstractions.js";
import { NotificationNotFoundError } from "~/admin/domain/errors.js";

type Answer = Record<string, { data?: unknown; meta?: unknown; error?: unknown }>;

/**
 * Answers every GraphQL request with the envelope of whichever operation it names, or throws the
 * given error. Only the client is faked, so the real gateway runs.
 */
function setup(answers: Answer = {}, thrown?: unknown) {
    const execute = vi.fn(async ({ query }: { query: string }) => {
        if (thrown) {
            throw thrown;
        }
        const field = Object.keys(answers).find(name =>
            new RegExp(`\\b${name}\\s*[({]`).test(query)
        );
        if (!field) {
            throw new Error(`No answer for query: ${query}`);
        }
        return { notifications: { [field]: { data: null, error: null, ...answers[field] } } };
    });

    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute } as MainGraphQLClient.Interface);
    NotificationsFeature.register(container);
    NotificationsPresenterFeature.register(container);

    return {
        list: container.resolve(ListNotificationsUseCase),
        counts: container.resolve(GetNotificationCountsUseCase),
        markRead: container.resolve(MarkNotificationReadUseCase),
        markAllRead: container.resolve(MarkAllNotificationsReadUseCase),
        archive: container.resolve(ArchiveNotificationUseCase),
        unarchive: container.resolve(UnarchiveNotificationUseCase),
        presenter: container.resolve(NotificationsPresenter)
    };
}

const notification = { id: "n-1", title: "Mentioned", read: false, archived: false };

const notAuthorized = {
    code: "Notifications/Notification/NotAuthorized",
    message: "Not authorized to access this notification."
};

describe("Notification use cases", () => {
    it("lists notifications", async () => {
        const { list } = setup({
            listNotifications: {
                data: [notification],
                meta: { totalCount: 1, hasMoreItems: false, cursor: null }
            }
        });

        const result = await list.execute({ archived: false });

        expect(result.isOk()).toBe(true);
        expect(result.value.items).toEqual([notification]);
    });

    it("fails with the API's code and message when listing is refused", async () => {
        const { list } = setup({ listNotifications: { error: notAuthorized } });

        const result = await list.execute({});

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Notifications/Notification/NotAuthorized")).toBe(true);
        expect(result.error.message).toBe(notAuthorized.message);
    });

    it("fails with the default code when the request never gets an answer", async () => {
        const { counts } = setup({}, new Error("Network error: Failed to fetch"));

        const result = await counts.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network error: Failed to fetch");
    });

    it.each([
        ["markRead", "markNotificationRead"],
        ["archive", "archiveNotification"],
        ["unarchive", "unarchiveNotification"]
    ] as const)(
        "%s fails with NotFound when the API returns no notification",
        async (name, field) => {
            const useCases = setup({ [field]: { data: null } });

            const result = await useCases[name].execute({ id: "n-1" });

            expect(result.isFail()).toBe(true);
            expect(result.error).toBeInstanceOf(NotificationNotFoundError);
            if (result.error.is("Notifications/Notification/NotFound")) {
                expect(result.error.data.id).toBe("n-1");
            } else {
                throw new Error("Expected Notifications/Notification/NotFound");
            }
        }
    );

    it("markRead returns the API's NotFound error with its data", async () => {
        const { markRead } = setup({
            markNotificationRead: {
                error: {
                    code: "Notifications/Notification/NotFound",
                    message: 'Notification with id "n-2" was not found!',
                    data: { id: "n-2" }
                }
            }
        });

        const result = await markRead.execute({ id: "n-2" });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        if (result.error.is("Notifications/Notification/NotFound")) {
            expect(result.error.data.id).toBe("n-2");
        } else {
            throw new Error("Expected Notifications/Notification/NotFound");
        }
    });

    it("markAllRead returns how many changed, or the API's error", async () => {
        expect(
            (await setup({ markAllNotificationsRead: { data: 3 } }).markAllRead.execute()).value
        ).toBe(3);

        const failed = await setup({
            markAllNotificationsRead: { error: notAuthorized }
        }).markAllRead.execute();
        expect(failed.isFail()).toBe(true);
        expect(failed.error.is("Notifications/Notification/NotAuthorized")).toBe(true);
    });
});

describe("NotificationsPresenter", () => {
    it("shows the API's message when the list fails to load", async () => {
        const { presenter } = setup({
            listNotifications: { error: notAuthorized },
            notificationCounts: { data: { inbox: 0, archive: 0, unread: 0 } }
        });

        await presenter.reload();

        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.error).toBe(notAuthorized.message);
    });

    it("keeps the last counts when counting fails", async () => {
        const { presenter } = setup({ notificationCounts: { error: notAuthorized } });

        await presenter.init();

        expect(presenter.vm.counts).toEqual({ inbox: 0, archive: 0, unread: 0 });
    });

    it("rejects with the API's error when marking as read fails", async () => {
        const { presenter } = setup({ markNotificationRead: { error: notAuthorized } });

        await expect(presenter.markRead("n-1")).rejects.toMatchObject({
            code: notAuthorized.code
        });
    });
});
