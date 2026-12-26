import type { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { ReviewTargetSync } from "@webiny/workflows/api/features/review/ReviewTargetSync/index.js";

class FailingReviewTargetSyncImpl implements ReviewTargetSync.Interface {
    canSync(): boolean {
        return true;
    }

    async sync(): ReviewTargetSync.Return {
        return Result.fail(new Error("The target revision is locked."));
    }
}

const FailingReviewTargetSync = ReviewTargetSync.createImplementation({
    implementation: FailingReviewTargetSyncImpl,
    dependencies: []
});

export const failTargetSync = (container: Container) => {
    container.register(FailingReviewTargetSync);
};
