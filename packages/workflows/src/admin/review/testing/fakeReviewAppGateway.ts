import { vi } from "vitest";
import type { Mock } from "vitest";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { ReviewAppGateway } from "~/admin/review/appGateway/abstractions.js";

export type ReviewAppGatewayOperation = Exclude<
    keyof ReviewAppGateway.Interface,
    "app" | "canHandle"
>;

type ReviewAppGatewayMocks = { [K in ReviewAppGatewayOperation]: Mock };

export interface FakeReviewAppGateway extends ReviewAppGatewayMocks {
    readonly app: WorkflowAppKind;
    canHandle: Mock<(namespace: string) => boolean>;
}

export const createFakeReviewAppGateway = (
    app: WorkflowAppKind,
    claimedNamespaces: string[]
): FakeReviewAppGateway => {
    return {
        app,
        canHandle: vi.fn((namespace: string) => claimedNamespaces.includes(namespace)),
        listWorkflows: vi.fn(),
        getTargetReview: vi.fn(),
        listStepCandidates: vi.fn(),
        listReviews: vi.fn(),
        requestReview: vi.fn(),
        cancelForDelete: vi.fn(),
        listBlockingReviews: vi.fn()
    };
};
