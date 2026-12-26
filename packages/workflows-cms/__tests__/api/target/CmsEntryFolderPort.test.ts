import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import { ReviewTargetFolderChain } from "@webiny/workflows/api/features/review/ReviewTargetFolderChain/index.js";
import { ReviewTargetReadAccess } from "@webiny/workflows/api/features/review/ReviewTargetReadAccess/index.js";
import { createContextHandler } from "~tests/api/__handler/context.js";
import { createWorkflowValuesWithAssignment } from "~tests/api/__workflows/workflow.js";
import { storeWorkflow } from "~tests/api/__workflows/workflow.js";
import { AUTHOR_NAMESPACE } from "~tests/api/__helpers/entries.js";
import { createAuthorEntry } from "~tests/api/__helpers/entries.js";
import { expectOk } from "~tests/api/__helpers/entries.js";
import { requestEntryReview } from "~tests/api/__helpers/engine.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { NOBODY } from "~tests/api/__helpers/identities.js";
import { READER } from "~tests/api/__helpers/identities.js";
import { REVIEW_TEAM } from "~tests/api/__helpers/identities.js";
import { REVIEWER } from "~tests/api/__helpers/identities.js";
import { WRITER } from "~tests/api/__helpers/identities.js";
import { CMS_ENTRY_READER_WITHOUT_MODEL } from "~tests/api/__helpers/permissions.js";
import { CMS_READER } from "~tests/api/__helpers/permissions.js";
import { CMS_READER_WITHOUT_GROUP_READ } from "~tests/api/__helpers/permissions.js";
import { FakeFolderLevelPermissions } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { registerTestUsers } from "~tests/api/__helpers/FakeListUsers.js";
import { addTestFolder } from "~tests/api/__helpers/FakeFolders.js";
import { failingFolderReads } from "~tests/api/__helpers/FakeFolders.js";
import { testFolders } from "~tests/api/__helpers/FakeFolders.js";
import { throwingAccessChecks } from "~tests/api/__helpers/ThrowingCmsEntryAccess.js";
import { throwOnAccessChecks } from "~tests/api/__helpers/ThrowingCmsEntryAccess.js";
import { createExtraModelPlugins } from "~tests/api/__cms/extraModels.js";
import { captureLoggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { loggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { CmsEntryFolderExistsService } from "~/api/features/target/CmsEntryFolderExistsService/index.js";
import { canUserReadInFolder } from "~tests/api/__helpers/userReadChecks.js";
import { FakeGetFlp } from "~tests/api/__helpers/FakeGetFlp.js";
import { disableFolderLevelPermissions } from "~tests/api/__helpers/FolderLevelPermissionsNotInUse.js";

const registerFakes = (container: Container) => {
    container.register(FakeFolderLevelPermissions);
    container.register(FakeGetFlp);
};

const NO_GROUP_READER_ID = "user-no-group-read";

const createAdminContext = async (): Promise<CmsContext> => {
    const { context } = createContextHandler({
        legacyPlugins: [...createExtraModelPlugins(), registerFakes, throwOnAccessChecks],
        permissionsByIdentity: {
            [READER.id]: CMS_READER,
            [WRITER.id]: CMS_ENTRY_READER_WITHOUT_MODEL,
            [NO_GROUP_READER_ID]: CMS_READER_WITHOUT_GROUP_READ
        }
    });
    return context();
};

const getFolderChain = (context: CmsContext): ReviewTargetFolderChain.Interface => {
    return context.container
        .resolveAll(ReviewTargetFolderChain)
        .find(item => item.canHandle(AUTHOR_NAMESPACE))!;
};

const getReadAccess = (context: CmsContext): ReviewTargetReadAccess.Interface => {
    return context.container
        .resolveAll(ReviewTargetReadAccess)
        .find(item => item.canHandle(AUTHOR_NAMESPACE))!;
};

const folderExists = (context: CmsContext, id: string, type: string) => {
    return context.container.resolve(CmsEntryFolderExistsService).exists({ id, type });
};

const addAuthorFolders = () => {
    addTestFolder({ id: "folder-parent", type: "cms:author" });
    addTestFolder({ id: "folder-child", type: "cms:author", parentId: "folder-parent" });
    addTestFolder({ id: "folder-grandchild", type: "cms:author", parentId: "folder-child" });
    addTestFolder({ id: "folder-sibling", type: "cms:author" });
};

describe("CMS folder port", () => {
    afterEach(() => {
        testFolders.clear();
        failingFolderReads.clear();
        folderLevels.clear();
        throwingAccessChecks.clear();
    });

    it("lists a folder and its ancestors, nearest first", async () => {
        const context = await createAdminContext();
        addAuthorFolders();
        const chain = getFolderChain(context);

        const nested = await chain.listFolderChainIds({
            model: AUTHOR_NAMESPACE,
            folderId: "folder-grandchild"
        });
        const topLevel = await chain.listFolderChainIds({
            model: AUTHOR_NAMESPACE,
            folderId: "folder-parent"
        });

        expect(nested).toEqual(["folder-grandchild", "folder-child", "folder-parent"]);
        expect(topLevel).toEqual(["folder-parent"]);
    });

    it("answers only for cms namespaces", async () => {
        const context = await createAdminContext();
        const chains = context.container.resolveAll(ReviewTargetFolderChain);

        expect(chains.some(item => item.canHandle("cms.author"))).toBe(true);
        expect(chains.some(item => item.canHandle("wb.page"))).toBe(false);
    });

    it("throws for a missing folder, a folder of another model and a failed read", async () => {
        const context = await createAdminContext();
        addAuthorFolders();
        addTestFolder({ id: "folder-book", type: "cms:book" });
        failingFolderReads.add("folder-sibling");
        const chain = getFolderChain(context);

        await expect(
            chain.listFolderChainIds({ model: AUTHOR_NAMESPACE, folderId: "folder-missing" })
        ).rejects.toThrow("Folder not found!");
        await expect(
            chain.listFolderChainIds({ model: AUTHOR_NAMESPACE, folderId: "folder-book" })
        ).rejects.toThrow('Folder "folder-book" is not a folder of "cms.author".');
        await expect(
            chain.listFolderChainIds({ model: AUTHOR_NAMESPACE, folderId: "folder-sibling" })
        ).rejects.toThrow("Storage is down.");
    });

    it("throws for an empty folder id or one containing #", async () => {
        const context = await createAdminContext();
        addAuthorFolders();
        const chain = getFolderChain(context);

        for (const folderId of ["", "folder-child#0001"]) {
            await expect(
                chain.listFolderChainIds({ model: AUTHOR_NAMESPACE, folderId })
            ).rejects.toThrow(`"${folderId}" is not a valid folder id.`);
        }
    });

    it("answers folder read access with the user's permissions", async () => {
        const context = await createAdminContext();
        folderLevels.set("folder-locked", new Map([[READER.id, "no-access"]]));
        const access = getReadAccess(context);

        const inRoot = await canUserReadInFolder(access, {
            userId: READER.id,
            model: AUTHOR_NAMESPACE,
            folderId: null
        });
        const inRootById = await canUserReadInFolder(access, {
            userId: READER.id,
            model: AUTHOR_NAMESPACE,
            folderId: "root"
        });
        const inFolder = await canUserReadInFolder(access, {
            userId: READER.id,
            model: AUTHOR_NAMESPACE,
            folderId: "folder-1"
        });
        const inLockedFolder = await canUserReadInFolder(access, {
            userId: READER.id,
            model: AUTHOR_NAMESPACE,
            folderId: "folder-locked"
        });

        expect(inRoot).toBe(true);
        expect(inRootById).toBe(true);
        expect(inFolder).toBe(true);
        expect(inLockedFolder).toBe(false);
    });

    it("denies a user without model read or without CMS permissions", async () => {
        const context = await createAdminContext();
        const access = getReadAccess(context);

        for (const userId of [WRITER.id, NOBODY.id]) {
            const canRead = await canUserReadInFolder(access, {
                userId,
                model: AUTHOR_NAMESPACE,
                folderId: null
            });
            expect(canRead).toBe(false);
        }
    });

    it("denies a user with model read but without group read", async () => {
        const context = await createAdminContext();
        const access = getReadAccess(context);

        const canRead = await canUserReadInFolder(access, {
            userId: NO_GROUP_READER_ID,
            model: AUTHOR_NAMESPACE,
            folderId: null
        });

        expect(canRead).toBe(false);
    });

    it("skips the folder check when folder-level permissions are not in use", async () => {
        folderLevels.set("folder-locked", new Map([[READER.id, "no-access"]]));
        const createReadAccess = async (legacyPlugins: Array<(container: Container) => void>) => {
            const { context } = createContextHandler({
                legacyPlugins: [...createExtraModelPlugins(), registerFakes, ...legacyPlugins],
                permissionsByIdentity: { [READER.id]: CMS_READER }
            });
            return getReadAccess(await context());
        };
        const readLocked = (access: ReviewTargetReadAccess.Interface) => {
            return canUserReadInFolder(access, {
                userId: READER.id,
                model: AUTHOR_NAMESPACE,
                folderId: "folder-locked"
            });
        };

        const inUse = await readLocked(await createReadAccess([]));
        const notInUse = await readLocked(await createReadAccess([disableFolderLevelPermissions]));

        expect(inUse).toBe(false);
        expect(notInUse).toBe(true);
    });

    it("denies another app's namespace, a missing or private model and a throwing check", async () => {
        const context = await createAdminContext();
        const access = getReadAccess(context);
        const ask = (model: string) => {
            return canUserReadInFolder(access, { userId: READER.id, model, folderId: null });
        };

        expect(await ask("wb.page")).toBe(false);
        expect(await ask("cms.missingModel")).toBe(false);
        expect(await ask("cms.secretNote")).toBe(false);
        throwingAccessChecks.add("canReadInFolder");
        expect(await ask(AUTHOR_NAMESPACE)).toBe(false);
    });

    it("finds a folder of a bindable model by id and type", async () => {
        const context = await createAdminContext();
        addAuthorFolders();
        addTestFolder({ id: "folder-book", type: "cms:book" });

        expect(await folderExists(context, "folder-child", "cms:author")).toBe(true);
        expect(await folderExists(context, "folder-book", "cms:book")).toBe(true);
    });

    it("does not find a missing folder or a folder of another type", async () => {
        const context = await createAdminContext();
        addAuthorFolders();
        addTestFolder({ id: "folder-book", type: "cms:book" });

        expect(await folderExists(context, "folder-missing", "cms:author")).toBe(false);
        expect(await folderExists(context, "folder-book", "cms:author")).toBe(false);
        expect(await folderExists(context, "", "cms:author")).toBe(false);
        expect(await folderExists(context, "folder-child#0001", "cms:author")).toBe(false);
    });

    it("does not find folders of another app, an unknown, private or unpublishable model", async () => {
        const context = await createAdminContext();
        addTestFolder({ id: "folder-page", type: "wb:page" });
        addTestFolder({ id: "folder-secret", type: "cms:secretNote" });
        addTestFolder({ id: "folder-setting", type: "cms:siteSetting" });
        addTestFolder({ id: "folder-unknown", type: "cms:unknownModel" });

        expect(await folderExists(context, "folder-page", "wb:page")).toBe(false);
        expect(await folderExists(context, "folder-secret", "cms:secretNote")).toBe(false);
        expect(await folderExists(context, "folder-setting", "cms:siteSetting")).toBe(false);
        expect(await folderExists(context, "folder-unknown", "cms:unknownModel")).toBe(false);
        expect(await folderExists(context, "folder-page", "page")).toBe(false);
    });

    it("throws when the folder read fails", async () => {
        const context = await createAdminContext();
        addAuthorFolders();
        failingFolderReads.add("folder-child");

        await expect(folderExists(context, "folder-child", "cms:author")).rejects.toThrow(
            "Storage is down."
        );
    });
});

describe("CMS folder rules in routing", () => {
    afterEach(() => {
        testFolders.clear();
        failingFolderReads.clear();
        folderLevels.clear();
        loggedErrors.length = 0;
    });

    it("routes a review in a descendant folder to the rule's user", async () => {
        addAuthorFolders();
        const admin = await createUserContext({
            legacyPlugins: [registerTestUsers],
            permissionsByIdentity: { [REVIEWER.id]: CMS_READER }
        });
        expectOk(
            await storeWorkflow(
                admin,
                createWorkflowValuesWithAssignment({
                    strategy: "none",
                    allowManualPick: false,
                    rules: [
                        {
                            id: "rule-1",
                            conditions: {
                                folder: {
                                    id: "folder-parent",
                                    type: "cms:author",
                                    includeDescendants: true
                                }
                            },
                            target: { type: "user", id: REVIEWER.id }
                        }
                    ]
                })
            )
        );
        const inGrandchild = await createAuthorEntry(admin, {
            name: "Ann",
            folderId: "folder-grandchild"
        });
        const inSibling = await createAuthorEntry(admin, {
            name: "Bob",
            folderId: "folder-sibling"
        });
        const inRoot = await createAuthorEntry(admin, { name: "Cid" });

        const routed = await requestEntryReview(admin, inGrandchild);
        const notMatched = await requestEntryReview(admin, inSibling);
        const rootReview = await requestEntryReview(admin, inRoot);

        expect(routed.currentStepState).toBe("inReview");
        expect(routed.currentOwnerId).toBe(REVIEWER.id);
        expect(routed.steps[0].assignment).toMatchObject({ source: "rule", ruleId: "rule-1" });
        for (const pooled of [notMatched, rootReview]) {
            expect(pooled.currentStepState).toBe("awaiting");
            expect(pooled.currentOwnerId).toBeNull();
            expect(pooled.steps[0].candidateTeamIds).toEqual([REVIEW_TEAM]);
            expect(pooled.steps[0].assignment).toMatchObject({ source: "pool" });
        }
    });

    it("falls through to the pool when the folder chain read fails", async () => {
        addAuthorFolders();
        failingFolderReads.add("folder-child");
        const admin = await createUserContext({
            legacyPlugins: [registerTestUsers, captureLoggedErrors],
            permissionsByIdentity: { [REVIEWER.id]: CMS_READER }
        });
        expectOk(
            await storeWorkflow(
                admin,
                createWorkflowValuesWithAssignment({
                    strategy: "none",
                    allowManualPick: false,
                    rules: [
                        {
                            id: "rule-1",
                            conditions: {
                                folder: {
                                    id: "folder-parent",
                                    type: "cms:author",
                                    includeDescendants: true
                                }
                            },
                            target: { type: "user", id: REVIEWER.id }
                        }
                    ]
                })
            )
        );
        const entry = await createAuthorEntry(admin, { name: "Ann", folderId: "folder-child" });

        const review = await requestEntryReview(admin, entry);

        expect(review.currentStepState).toBe("awaiting");
        expect(review.currentOwnerId).toBeNull();
        expect(review.steps[0].assignment).toMatchObject({
            source: "pool",
            reason: "Routing failed; the step went to the pool."
        });
        expect(loggedErrors.map(item => item.message)).toEqual([
            "Routing failed; the step went to the pool."
        ]);
    });
});
