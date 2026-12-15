import { ReviewWebsocketSender } from "~/api/features/notifications/ReviewWebsocketSender/index.js";

export class RecordingReviewWebsocketSender implements ReviewWebsocketSender.Interface {
    public readonly calls: ReviewWebsocketSender.SendParams[] = [];
    public mode: "ok" | "throw" = "ok";

    public async send(params: ReviewWebsocketSender.SendParams): Promise<void> {
        this.calls.push(structuredClone(params));
        if (this.mode === "throw") {
            throw new Error("The sender crashed.");
        }
    }
}
