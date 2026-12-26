import { ReviewTargetLoader } from "~/api/features/review/ReviewTargetLoader/index.js";
import { ARTICLE_MODEL } from "./fixtures.js";
import { targetContext } from "./fixtures.js";

export const MISSING_TARGET_ID = "article-missing";

class FakeReviewTargetLoaderImpl implements ReviewTargetLoader.Interface {
    canLoad(model: string): boolean {
        return model === ARTICLE_MODEL;
    }

    async load(params: ReviewTargetLoader.LoadParams): Promise<ReviewTargetLoader.Target | null> {
        if (params.targetId === MISSING_TARGET_ID) {
            return null;
        }
        const title = `Article ${params.targetId}`;
        return {
            title,
            context: { ...targetContext, title }
        };
    }
}

export const FakeReviewTargetLoader = ReviewTargetLoader.createImplementation({
    implementation: FakeReviewTargetLoaderImpl,
    dependencies: []
});
