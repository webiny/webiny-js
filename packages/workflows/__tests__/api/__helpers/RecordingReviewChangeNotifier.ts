import { ReviewChangeNotifierService } from "~/api/features/notifications/ReviewChangeNotifierService/index.js";

export class RecordingReviewChangeNotifier implements ReviewChangeNotifierService.Interface {
    public readonly calls: ReviewChangeNotifierService.Params[] = [];
    public mode: "ok" | "throw" = "ok";

    public async notify(params: ReviewChangeNotifierService.Params): Promise<void> {
        this.calls.push(structuredClone(params));
        if (this.mode === "throw") {
            throw new Error("The change notifier crashed.");
        }
    }
}
