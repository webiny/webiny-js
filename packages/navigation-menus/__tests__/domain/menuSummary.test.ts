import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { GroupOwnerLiveness } from "~/api/domain/GroupOwnerLiveness.js";
import { NodeIssueCounts } from "~/api/domain/NodeIssueCounts.js";
import { MenuAttention } from "~/api/domain/MenuAttention.js";
import type { MenuAttentionInput } from "~/api/domain/MenuAttention.js";
import { OWNER_STALE_AFTER_MS } from "~/api/domain/constants.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";

const now = new Date("2026-12-03T12:00:00.000Z");

const ownerOf = (patch: Partial<NavigationMenuGroupOwner>): NavigationMenuGroupOwner => ({
    groupKey: "group-aaaa",
    ownerToken: "token",
    heartbeatAt: new Date(now.getTime() - 1000).toISOString(),
    everBuilt: false,
    slugConflict: false,
    deletionsHandledAt: {},
    buildErrors: {},
    syncHandledAt: {},
    syncErrors: {},
    ...patch
});

const quiet = (): MenuAttentionInput => ({
    slugConflict: false,
    buildError: false,
    syncError: false,
    issues: { broken: 0, urlNotBuilt: 0, unknownType: 0, queryInvalid: 0 },
    missingTranslation: 0
});

describe("menu summary helpers", () => {
    it("heartbeat freshness", () => {
        const at = (age: number) =>
            ownerOf({ heartbeatAt: new Date(now.getTime() - age).toISOString() });
        expect(GroupOwnerLiveness.isHeartbeatFresh(at(OWNER_STALE_AFTER_MS - 1), now)).toBe(true);
        expect(GroupOwnerLiveness.isHeartbeatFresh(at(OWNER_STALE_AFTER_MS), now)).toBe(false);
        expect(GroupOwnerLiveness.isHeartbeatFresh(ownerOf({ ownerToken: undefined }), now)).toBe(
            false
        );
        expect(GroupOwnerLiveness.isHeartbeatFresh(null, now)).toBe(false);
    });

    it("NodeIssueCounts.count counts nodes", () => {
        expect(
            NodeIssueCounts.count({
                a: [{ code: "notLive" }],
                b: [{ code: "urlNotBuilt" }, { code: "generatedUrlNotBuilt" }],
                c: [{ code: "unknownType" }],
                d: [{ code: "queryInvalid" }]
            })
        ).toEqual({ broken: 1, urlNotBuilt: 1, unknownType: 1, queryInvalid: 1 });
    });

    it("MenuAttention.isNeeded", () => {
        expect(MenuAttention.isNeeded(quiet())).toBe(false);
        expect(MenuAttention.isNeeded({ ...quiet(), slugConflict: true })).toBe(true);
        expect(MenuAttention.isNeeded({ ...quiet(), buildError: true })).toBe(true);
        expect(MenuAttention.isNeeded({ ...quiet(), syncError: true })).toBe(true);
        expect(MenuAttention.isNeeded({ ...quiet(), missingTranslation: 1 })).toBe(true);
        for (const key of ["broken", "urlNotBuilt", "unknownType", "queryInvalid"] as const) {
            const input = quiet();
            input.issues[key] = 1;
            expect(MenuAttention.isNeeded(input)).toBe(true);
        }
    });
});
