import { ReviewNotificationSink } from "~/api/features/notifications/ReviewNotificationSink/index.js";
import { SECRET } from "./secret.js";

export class RecordingSink implements ReviewNotificationSink.Interface {
    public readonly received: ReviewNotificationSink.Params[] = [];
    public mode: "ok" | "throw" = "ok";

    public async receive(params: ReviewNotificationSink.Params): Promise<void> {
        this.received.push(structuredClone(params));
        if (this.mode === "throw") {
            throw new Error(`The sink crashed ${SECRET}.`);
        }
    }
}
