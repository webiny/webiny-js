import { ReviewTargetLoader } from "@webiny/workflows/api/features/review/ReviewTargetLoader/index.js";
import { ADMIN } from "./identities.js";

// A stand-in `cms.article` loader, so WB tests can create a Headless CMS review.
class FakeCmsEntryTargetLoaderImpl implements ReviewTargetLoader.Interface {
    public canLoad(model: string): boolean {
        return model === "cms.article";
    }

    public async load(): Promise<ReviewTargetLoader.Target | null> {
        return {
            title: "Article 1",
            context: {
                folder: null,
                modelId: "article",
                title: "Article 1",
                contentTypeName: "Article",
                author: { id: ADMIN.id, displayName: ADMIN.displayName }
            }
        };
    }
}

export const FakeCmsEntryTargetLoader = ReviewTargetLoader.createImplementation({
    implementation: FakeCmsEntryTargetLoaderImpl,
    dependencies: []
});
