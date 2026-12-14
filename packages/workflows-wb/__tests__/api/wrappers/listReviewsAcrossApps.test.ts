import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { ReviewWithViewerFlags } from "@webiny/workflows/api/domain/review/types.js";
import { ListReviewsAcrossAppsUseCase } from "@webiny/workflows/api/features/review/ListReviewsAcrossApps/index.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createPage } from "~tests/api/__helpers/pages.js";
import { expectOk } from "~tests/api/__helpers/pages.js";
import { requestPageReview } from "~tests/api/__helpers/engine.js";
import { storeWbWorkflow } from "~tests/api/__helpers/engine.js";
import { REVIEWER } from "~tests/api/__helpers/identities.js";
import { WB_READER } from "~tests/api/__helpers/identities.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { folderPermissionLists } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { scriptTargetReads } from "~tests/api/__helpers/ScriptedWbPageTargetReads.js";
import { targetReads } from "~tests/api/__helpers/ScriptedWbPageTargetReads.js";
import { cmsEntryReads } from "~tests/api/__helpers/CountingCmsEntryReads.js";
import { countCmsEntryReads } from "~tests/api/__helpers/CountingCmsEntryReads.js";
import { resetCmsEntryReads } from "~tests/api/__helpers/CountingCmsEntryReads.js";

/**
 * Admin stores the pages workflow; REQUESTER's reviews of a root page and of a page in
 * "folder-locked", both awaiting team-1.
 */
const createScenario = async () => {
    const admin = await createUserContext();
    await storeWbWorkflow(admin);
    const page = await createPage(admin, { title: "Page A" });
    const lockedPage = await createPage(admin, { title: "Locked", folderId: "folder-locked" });
    const review = await requestPageReview(admin, page);
    const lockedReview = await requestPageReview(admin, lockedPage);
    return { review, lockedReview };
};

/** A context as the identity that counts the engine calls, the page reads and the entry reads. */
const asUser = (identity: IdentityData, permissions: SecurityPermission[]) => {
    return createUserContext({
        identity,
        permissions,
        legacyPlugins: [countEngineCalls, scriptTargetReads, countCmsEntryReads]
    });
};

const list = (context: CmsContext, input: ListReviewsAcrossAppsUseCase.Input) => {
    return context.container.resolve(ListReviewsAcrossAppsUseCase).execute(input);
};

const sortedIds = (rows: ReviewWithViewerFlags[]): string[] => {
    return rows.map(row => row.review.id).sort();
};

describe("review list across apps with the app read filters (D1, C1)", () => {
    beforeEach(() => {
        engineCalls.length = 0;
        targetReads.length = 0;
        resetCmsEntryReads();
    });

    afterEach(() => {
        folderLevels.clear();
        folderPermissionLists.count = 0;
    });

    it("lists the pool of every app the viewer reads, from the review records only", async () => {
        const { review, lockedReview } = await createScenario();
        const reviewer = await asUser(REVIEWER, WB_READER);

        const result = expectOk(await list(reviewer, { scope: "pool" }));

        expect(sortedIds(result.items)).toEqual([review.id, lockedReview.id].sort());
        // One engine list; no page or entry is read (D1).
        expect(engineCalls).toEqual(["ListReviews"]);
        expect(targetReads).toEqual([]);
        expect(cmsEntryReads.getEntryById).toBe(0);
        expect(cmsEntryReads.getRevisionById).toBe(0);
        // The review records' own batch confirm (Q78): reviews are stored as entries.
        expect(cmsEntryReads.getEntriesByIds).toBe(1);
    });

    it("does not list a pool review in a folder the viewer cannot read", async () => {
        const { review } = await createScenario();
        folderLevels.set("folder-locked", new Map([[REVIEWER.id, "no-access"]]));
        const reviewer = await asUser(REVIEWER, WB_READER);

        const result = expectOk(await list(reviewer, { scope: "pool" }));

        expect(sortedIds(result.items)).toEqual([review.id]);
    });

    it("lists nothing without a storage list when the viewer reads no app", async () => {
        await createScenario();
        const reviewer = await asUser(REVIEWER, []);

        const result = expectOk(await list(reviewer, { scope: "pool" }));

        expect(result).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
        expect(engineCalls).toEqual([]);
    });
});
