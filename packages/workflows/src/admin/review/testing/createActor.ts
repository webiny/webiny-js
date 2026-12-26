import type { ReviewActor } from "~/admin/review/domain/types.js";

export const createActor = (overrides: Partial<ReviewActor> = {}): ReviewActor => {
    return {
        type: "user",
        id: "user-1",
        displayName: "Maja Kos",
        identityType: null,
        ...overrides
    };
};
