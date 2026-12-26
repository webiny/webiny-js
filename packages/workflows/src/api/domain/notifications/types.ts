export interface NotificationTransportInfo {
    id: string;
    title: string;
    description: string | null;
}

export type WorkflowNotificationEvent =
    | "poolReached"
    | "assigned"
    | "reassigned"
    | "takenOver"
    | "approved"
    | "rejected"
    | "failed"
    | "cancelled";

export type NotificationLink = "content" | "reviewDetails";

export interface NotificationMessage {
    title: string;
    body: string;
    subject: string;
    text: string;
    linkLabel: string;
    link: NotificationLink;
    footer: string;
}

export interface NotificationDetails {
    contentType: string | null;
    contentTitle: string;
    stepNumber: number;
    stepCount: number;
    stepTitle: string;
    requester: string;
}

export interface WorkflowNotificationWebsocketData {
    event: WorkflowNotificationEvent;
    reviewId: string;
    stepId: string | null;
    namespace: string;
    targetId: string;
    targetRevisionId: string;
    title: string;
    body: string;
    link: NotificationLink;
    linkLabel: string;
}

export type WorkflowReviewChangedKind =
    | "requested"
    | "stepStarted"
    | "stepApproved"
    | "stepRestarted";

export interface WorkflowReviewChangedWebsocketData {
    kind: WorkflowReviewChangedKind;
    reviewId: string;
    stepId: string | null;
    namespace: string;
    targetId: string;
    targetRevisionId: string;
}

export interface ApprovedMessageParams {
    contentTitle: string;
}

export interface AssignedMessageParams {
    contentTitle: string;
    stepTitle: string;
    reason: string | null;
    reassignedBy: string | null;
}

export interface CancelledMessageParams {
    contentTitle: string;
    stepTitle: string;
    canceller: string;
    reason: string | null;
}

export interface FailedMessageParams {
    contentTitle: string;
    stepTitle: string;
    reason: string;
}

export interface PoolReachedMessageParams {
    contentTitle: string;
    stepTitle: string;
    requester: string;
    teamNames: string | null;
}

export interface ReassignedMessageParams {
    contentTitle: string;
    stepTitle: string;
    operator: string;
    newOwner: string;
}

export interface RejectedMessageParams {
    contentTitle: string;
    stepTitle: string;
    decider: string;
    comment: string | null;
}

export interface TakenOverMessageParams {
    contentTitle: string;
    stepTitle: string;
    taker: string;
}

export interface PoolGroupRecipient {
    id: string;
    teamIds: string[];
}

export interface PoolRecipientGroup<T extends PoolGroupRecipient> {
    teamIds: string[];
    recipients: T[];
}
