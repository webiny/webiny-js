import { createFeature } from "@webiny/feature/admin";
import { NotificationsGateway } from "./api/NotificationsGateway.js";
import { ListNotificationsUseCase } from "./listNotifications/ListNotificationsUseCase.js";
import { GetNotificationCountsUseCase } from "./getNotificationCounts/GetNotificationCountsUseCase.js";
import { MarkNotificationReadUseCase } from "./markNotificationRead/MarkNotificationReadUseCase.js";
import { MarkAllNotificationsReadUseCase } from "./markAllNotificationsRead/MarkAllNotificationsReadUseCase.js";
import { ArchiveNotificationUseCase } from "./archiveNotification/ArchiveNotificationUseCase.js";
import { UnarchiveNotificationUseCase } from "./unarchiveNotification/UnarchiveNotificationUseCase.js";
import { ListNotificationsUseCase as ListNotificationsAbstraction } from "./listNotifications/abstractions.js";
import { GetNotificationCountsUseCase as GetNotificationCountsAbstraction } from "./getNotificationCounts/abstractions.js";
import { MarkNotificationReadUseCase as MarkNotificationReadAbstraction } from "./markNotificationRead/abstractions.js";
import { MarkAllNotificationsReadUseCase as MarkAllNotificationsReadAbstraction } from "./markAllNotificationsRead/abstractions.js";
import { ArchiveNotificationUseCase as ArchiveNotificationAbstraction } from "./archiveNotification/abstractions.js";
import { UnarchiveNotificationUseCase as UnarchiveNotificationAbstraction } from "./unarchiveNotification/abstractions.js";

/**
 * The notification use cases and the gateway they share.
 */
export const NotificationsFeature = createFeature({
    name: "Notifications/Api",
    register(container) {
        container.register(NotificationsGateway).inSingletonScope();
        container.register(ListNotificationsUseCase);
        container.register(GetNotificationCountsUseCase);
        container.register(MarkNotificationReadUseCase);
        container.register(MarkAllNotificationsReadUseCase);
        container.register(ArchiveNotificationUseCase);
        container.register(UnarchiveNotificationUseCase);
    },
    resolve(container) {
        return {
            listNotifications: container.resolve(ListNotificationsAbstraction),
            getNotificationCounts: container.resolve(GetNotificationCountsAbstraction),
            markNotificationRead: container.resolve(MarkNotificationReadAbstraction),
            markAllNotificationsRead: container.resolve(MarkAllNotificationsReadAbstraction),
            archiveNotification: container.resolve(ArchiveNotificationAbstraction),
            unarchiveNotification: container.resolve(UnarchiveNotificationAbstraction)
        };
    }
});
