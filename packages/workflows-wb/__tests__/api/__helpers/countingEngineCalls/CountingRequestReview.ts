import type { Container } from "@webiny/di";
import { RequestReviewUseCase } from "@webiny/workflows/api/features/review/RequestReview/index.js";
import { engineCalls } from "./engineCalls.js";

class CountingRequestReview implements RequestReviewUseCase.Interface {
    public constructor(private decoratee: RequestReviewUseCase.Interface) {}

    public async execute(input: RequestReviewUseCase.Input): RequestReviewUseCase.Return {
        engineCalls.push("RequestReview");
        return this.decoratee.execute(input);
    }
}

export const countRequestReviewCalls = (container: Container): void => {
    container.registerDecorator(
        RequestReviewUseCase.createDecorator({ decorator: CountingRequestReview, dependencies: [] })
    );
};
