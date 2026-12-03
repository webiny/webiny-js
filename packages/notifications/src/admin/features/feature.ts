import { createFeature } from "@webiny/feature/admin";
import { NotificationsGateway } from "./api/NotificationsGateway.js";
import { ListNotificationsUseCase } from "./listNotifications/ListNotificationsUseCase.js";
import { GetNotificationCountsUseCase } from "./getNotificationCounts/GetNotificationCountsUseCase.js";
import { MarkNotificationReadUseCase } from "./markNotificationRead/MarkNotificationReadUseCase.js";
import { MarkAllNotificationsReadUseCase } from "./markAllNotificationsRead/MarkAllNotificationsReadUseCase.js";
import { ArchiveNotificationUseCase } from "./archiveNotification/ArchiveNotificationUseCase.js";
import { UnarchiveNotificationUseCase } from "./unarchiveNotification/UnarchiveNotificationUseCase.js";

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
    }
});
