import type { Container } from "@webiny/di";
import { CancelReviewsForDeleteUseCase } from "~/admin/review/useCases/cancelReviewsForDelete/abstractions.js";
import { ListBlockingReviewsUseCase } from "~/admin/review/useCases/listBlockingReviews/abstractions.js";
import type { TrashUseCaseFakes } from "./createTrashUseCaseFakes.js";

export const registerTrashUseCaseFakes = (container: Container, fakes: TrashUseCaseFakes): void => {
    container.registerInstance(CancelReviewsForDeleteUseCase, fakes.cancelReviewsForDelete);
    container.registerInstance(ListBlockingReviewsUseCase, fakes.listBlockingReviews);
};
