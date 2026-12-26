import { ReviewTargetLink } from "~/api/features/notifications/ReviewTargetLink/index.js";

export class FakeReviewTargetLink implements ReviewTargetLink.Interface {
    public readonly paths: string[] = [];

    public canLink(model: string): boolean {
        return model.startsWith("cms.");
    }

    public getPath(params: ReviewTargetLink.Params): string {
        const path = `/cms/content-entries/article?id=${encodeURIComponent(params.targetRevisionId)}`;
        this.paths.push(path);
        return path;
    }
}
