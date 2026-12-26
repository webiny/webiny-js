import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/feature/api";
import { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewListReadFilter } from "~/api/domain/review/types.js";
import { ReviewListReadFilterProvider } from "~/api/features/review/ReviewListReadFilterProvider/index.js";

export type FixedReadFilter = ReviewListReadFilter | null;

export const registerFixedReadFilterProvider = (
    container: Container,
    filter: FixedReadFilter
): void => {
    class FixedReviewListReadFilterProvider implements ReviewListReadFilterProvider.Interface {
        public async build(): ReviewListReadFilterProvider.Return {
            if (!filter) {
                return Result.fail(new ReviewPersistenceError(new Error("Storage is down.")));
            }
            return Result.ok(filter);
        }
    }

    container.register(
        ReviewListReadFilterProvider.createImplementation({
            implementation: FixedReviewListReadFilterProvider,
            dependencies: []
        })
    );
};
