import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { MailerSettingsBeforeSaveEventHandler } from "./abstractions.js";
import { MailerSettingsAfterSaveEventHandler } from "./abstractions.js";
import type { MailerSettingsBeforeSavePayload } from "./abstractions.js";
import type { MailerSettingsAfterSavePayload } from "./abstractions.js";

export class MailerSettingsBeforeSaveEvent extends DomainEvent<MailerSettingsBeforeSavePayload> {
    eventType = "mailer.settings.beforeSave" as const;

    getHandlerAbstraction() {
        return MailerSettingsBeforeSaveEventHandler;
    }
}

export class MailerSettingsAfterSaveEvent extends DomainEvent<MailerSettingsAfterSavePayload> {
    eventType = "mailer.settings.afterSave" as const;

    getHandlerAbstraction() {
        return MailerSettingsAfterSaveEventHandler;
    }
}
