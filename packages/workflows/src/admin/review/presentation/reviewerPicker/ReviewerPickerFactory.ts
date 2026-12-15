import { createAbstraction } from "@webiny/feature/admin";
import type { ReviewerPickerPresenter } from "./abstractions.js";

export interface IReviewerPickerFactory {
    create(): ReviewerPickerPresenter.Interface;
}

export const ReviewerPickerFactory = createAbstraction<IReviewerPickerFactory>(
    "Workflows/ReviewerPickerFactory"
);

export namespace ReviewerPickerFactory {
    export type Interface = IReviewerPickerFactory;
}
