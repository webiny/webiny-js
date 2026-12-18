import { Result } from "@webiny/feature/api";
import { CreateNotificationUseCase } from "@webiny/notifications/api/features/CreateNotification/index.js";
import { NotificationPersistenceError } from "@webiny/notifications/api/domain/notification/errors.js";
import { SECRET } from "./secret.js";

/** Records every input; fails or throws for the recipient ids it is told to. */
export class RecordingCreateNotification {
    public readonly created: CreateNotificationUseCase.Input[] = [];
    public readonly failFor = new Set<string>();
    public readonly throwFor = new Set<string>();

    public async execute(input: CreateNotificationUseCase.Input) {
        if (this.throwFor.has(input.recipientId)) {
            throw new Error(`The storage crashed ${SECRET}.`);
        }
        if (this.failFor.has(input.recipientId)) {
            return Result.fail(new NotificationPersistenceError(new Error(SECRET)));
        }
        this.created.push(input);
        return Result.ok({});
    }
}
