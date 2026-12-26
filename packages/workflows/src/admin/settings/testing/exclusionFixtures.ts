import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import { createExclusion } from "./settingsFixtures.js";

export const EXCLUSIONS_NOW = Date.parse("2026-10-19T10:00:00.000Z");

export const ZAGREB = "Europe/Zagreb";

export const NEW_YORK = "America/New_York";

export const TOKYO = "Asia/Tokyo";

export const createAnaExclusion = (): WorkflowExclusion => {
    return createExclusion({
        userId: "user-ana",
        reason: "On leave",
        endsOn: "2026-10-20T21:59:59.999Z"
    });
};

export const createBenExclusion = (): WorkflowExclusion => {
    return createExclusion({ userId: "user-ben", reason: null, endsOn: null });
};

export const createCidExclusion = (): WorkflowExclusion => {
    return createExclusion({
        userId: "user-cid",
        reason: "Workload",
        endsOn: "2026-10-10T21:59:59.999Z"
    });
};
