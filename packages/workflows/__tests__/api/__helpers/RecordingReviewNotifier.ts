import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/index.js";

export class RecordingReviewNotifier implements ReviewNotifierService.Interface {
    public readonly calls: ReviewNotifierService.Params[] = [];
    public mode: "ok" | "throw" = "ok";

    public async notify(params: ReviewNotifierService.Params): Promise<void> {
        this.calls.push(structuredClone(params));
        if (this.mode === "throw") {
            throw new Error("The notifier crashed.");
        }
    }
}
