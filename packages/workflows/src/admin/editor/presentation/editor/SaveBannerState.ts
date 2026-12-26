export interface MessageBannerState {
    kind: "message";
    message: string;
}

export interface DuplicateBannerState {
    kind: "duplicate";
    message: string;
    workflowId: string;
    workflowName: string;
}

export interface TransportBannerState {
    kind: "transport";
}

export type SaveBannerState = MessageBannerState | DuplicateBannerState | TransportBannerState;
