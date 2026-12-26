import { createAbstraction } from "@webiny/feature/api";

export interface ReviewWebsocketSendParams {
    reviewId: string;
    event: string;
    recipientIds: string[];
    action: string;
    data: object;
}

export interface IReviewWebsocketSender {
    send(params: ReviewWebsocketSendParams): Promise<void>;
}

export const ReviewWebsocketSender = createAbstraction<IReviewWebsocketSender>(
    "Workflows/ReviewWebsocketSender"
);

export namespace ReviewWebsocketSender {
    export type Interface = IReviewWebsocketSender;
    export type SendParams = ReviewWebsocketSendParams;
}
