/**
 * @vitest-environment jsdom
 */
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { EntryActionCancelledError } from "~/domain/contentEntry/errors.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsContentEntryRevision } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { CmsModelContext as CmsModelContextImpl } from "~/features/contentEntry/CmsModelContext.js";
import { ListRevisionsUseCase } from "~/features/contentEntry/listRevisions/abstractions.js";
import { CreateRevisionFromUseCase } from "~/features/contentEntry/createRevisionFrom/abstractions.js";
import { DeleteEntryRevisionUseCase } from "~/features/contentEntry/deleteEntryRevision/abstractions.js";
import { PublishEntryUseCase } from "~/features/contentEntry/publishEntry/abstractions.js";
import { UnpublishEntryUseCase } from "~/features/contentEntry/unpublishEntry/abstractions.js";
import { UpdateRevisionDescriptionUseCase } from "~/features/contentEntry/updateRevisionDescription/abstractions.js";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { Identity } from "@webiny/app-admin/domain/Identity.js";
import { RevisionsListPresenter as Abstraction } from "./abstractions.js";
import { RevisionsListPresenter } from "./RevisionsListPresenter.js";

const MODEL: CmsModel = {
    modelId: "testModel",
    name: "Test Model",
    singularApiName: "TestModel",
    pluralApiName: "TestModels",
    fields: [],
    layout: [],
    group: "group-1",
    titleFieldId: "title",
    descriptionFieldId: null,
    imageFieldId: null,
    tags: [],
    savedOn: ""
} as unknown as CmsModel;

function createRevisionDto(
    entryId: string,
    version: number,
    status: "draft" | "published" | "unpublished" = "draft"
): CmsContentEntryRevision {
    return {
        id: `${entryId}#${String(version).padStart(4, "0")}`,
        modelId: MODEL.modelId,
        savedOn: "2024-01-01T00:00:00Z",
        deletedOn: null,
        firstPublishedOn: null,
        lastPublishedOn: null,
        createdBy: { id: "user-1", displayName: "Test User", type: "admin" },
        deletedBy: null,
        revisionCreatedOn: "2024-01-01T00:00:00Z",
        revisionSavedOn: "2024-01-01T00:00:00Z",
        revisionModifiedOn: null,
        revisionDeletedOn: null,
        revisionFirstPublishedOn: null,
        revisionLastPublishedOn: null,
        revisionCreatedBy: { id: "user-1", displayName: "Test User", type: "admin" },
        revisionSavedBy: { id: "user-1", displayName: "Test User", type: "admin" },
        revisionModifiedBy: null,
        revisionDeletedBy: null,
        revisionFirstPublishedBy: null,
        revisionLastPublishedBy: null,
        wbyAco_location: { folderId: "root" },
        meta: {
            title: `Revision ${version}`,
            locked: status !== "draft",
            status,
            version
        }
    } as unknown as CmsContentEntryRevision;
}

function createEntryDto(entryId: string, version: number): CmsContentEntry {
    return {
        id: `${entryId}#${String(version).padStart(4, "0")}`,
        entryId,
        meta: { title: `Entry v${version}`, status: "draft", version, locked: false },
        values: {},
        createdBy: { id: "user-1", displayName: "Test User", type: "admin" },
        createdOn: "2024-01-01T00:00:00Z",
        savedOn: "2024-01-01T00:00:00Z"
    } as unknown as CmsContentEntry;
}

interface TestSetup {
    presenter: Abstraction.Interface;
    listRevisions: { execute: Mock };
    createRevisionFrom: { execute: Mock };
    deleteEntryRevision: { execute: Mock };
    unpublishEntry: { execute: Mock };
    confirmation: { confirm: Mock };
}

const FULL_ACCESS: Identity.Permission[] = [{ name: "cms.*" }];

const createIdentity = (permissions: Identity.Permission[]): Identity => {
    return Identity.createAuthenticated({
        id: "user-1",
        type: "admin",
        displayName: "Test User",
        permissions
    } as unknown as Identity.Data);
};

function setup(permissions: Identity.Permission[] = FULL_ACCESS): TestSetup {
    const container = new Container();
    const identity = createIdentity(permissions);
    container.registerInstance(IdentityContext, {
        getIdentity: () => identity,
        setIdentity: vi.fn(),
        clear: vi.fn()
    });

    container.register(CmsModelContextImpl).inSingletonScope();
    container.resolve(CmsModelContext).setModel(MODEL);

    const listRevisions = { execute: vi.fn() };
    const createRevisionFrom = { execute: vi.fn() };
    const deleteEntryRevision = { execute: vi.fn() };
    const confirmation = { confirm: vi.fn() };

    container.registerInstance(ListRevisionsUseCase, listRevisions);
    container.registerInstance(CreateRevisionFromUseCase, createRevisionFrom);
    container.registerInstance(DeleteEntryRevisionUseCase, deleteEntryRevision);
    container.registerInstance(PublishEntryUseCase, { execute: vi.fn() });
    const unpublishEntry = { execute: vi.fn() };
    container.registerInstance(UnpublishEntryUseCase, unpublishEntry);
    container.registerInstance(UpdateRevisionDescriptionUseCase, { execute: vi.fn() });
    container.registerInstance(Confirmation, confirmation as unknown as Confirmation.Interface);

    container.register(RevisionsListPresenter).inSingletonScope();
    const presenter = container.resolve(Abstraction);

    return {
        presenter,
        listRevisions,
        createRevisionFrom,
        deleteEntryRevision,
        unpublishEntry,
        confirmation
    };
}

describe("RevisionsListPresenter", () => {
    let ctx: TestSetup;

    beforeEach(() => {
        ctx = setup();
    });

    describe("init", () => {
        it("should load revisions and set them on the vm", async () => {
            const revisions = [createRevisionDto("abc", 2), createRevisionDto("abc", 1)];
            ctx.listRevisions.execute.mockResolvedValue(Result.ok(revisions));

            await ctx.presenter.init("abc");

            expect(ctx.listRevisions.execute).toHaveBeenCalledWith({
                model: MODEL,
                entryId: "abc"
            });
            expect(ctx.presenter.vm.revisions).toEqual(revisions);
            expect(ctx.presenter.vm.loading).toBe(false);
        });

        it("should handle errors silently", async () => {
            ctx.listRevisions.execute.mockResolvedValue(
                Result.fail(new DomainError({ message: "Network error" }))
            );

            await ctx.presenter.init("abc");

            expect(ctx.presenter.vm.revisions).toEqual([]);
            expect(ctx.presenter.vm.loading).toBe(false);
        });
    });

    describe("createRevision", () => {
        it("should refresh the revisions list after creating a revision", async () => {
            const initialRevisions = [createRevisionDto("abc", 1)];
            const updatedRevisions = [createRevisionDto("abc", 2), createRevisionDto("abc", 1)];
            const newEntry = createEntryDto("abc", 2);

            ctx.listRevisions.execute
                .mockResolvedValueOnce(Result.ok(initialRevisions))
                .mockResolvedValueOnce(Result.ok(updatedRevisions));
            ctx.createRevisionFrom.execute.mockResolvedValue(Result.ok(newEntry));

            await ctx.presenter.init("abc");
            expect(ctx.presenter.vm.revisions).toHaveLength(1);

            const result = await ctx.presenter.createRevision("abc#0001");

            expect(result).toEqual(newEntry);
            expect(ctx.listRevisions.execute).toHaveBeenCalledTimes(2);
            expect(ctx.presenter.vm.revisions).toHaveLength(2);
            expect(ctx.presenter.vm.revisions).toEqual(updatedRevisions);
        });

        it("should not refresh on failure", async () => {
            const initialRevisions = [createRevisionDto("abc", 1)];
            ctx.listRevisions.execute.mockResolvedValue(Result.ok(initialRevisions));
            ctx.createRevisionFrom.execute.mockResolvedValue(
                Result.fail(new DomainError({ message: "fail" }))
            );

            await ctx.presenter.init("abc");

            const result = await ctx.presenter.createRevision("abc#0001");

            expect(result).toBeNull();
            expect(ctx.listRevisions.execute).toHaveBeenCalledTimes(1);
            expect(ctx.presenter.vm.revisions).toHaveLength(1);
        });
    });

    describe("deleteRevision", () => {
        it("should refresh the revisions list after deleting a revision", async () => {
            const initialRevisions = [createRevisionDto("abc", 2), createRevisionDto("abc", 1)];
            const updatedRevisions = [createRevisionDto("abc", 1)];

            ctx.listRevisions.execute
                .mockResolvedValueOnce(Result.ok(initialRevisions))
                .mockResolvedValueOnce(Result.ok(updatedRevisions));
            // The real dialog resolves with undefined (onConfirm is called with no data).
            ctx.confirmation.confirm.mockResolvedValue(undefined);
            ctx.deleteEntryRevision.execute.mockResolvedValue(Result.ok());

            await ctx.presenter.init("abc");
            expect(ctx.presenter.vm.revisions).toHaveLength(2);

            const deleted = await ctx.presenter.deleteRevision("abc#0002");

            expect(deleted).toBe(true);
            expect(ctx.listRevisions.execute).toHaveBeenCalledTimes(2);
            expect(ctx.presenter.vm.revisions).toHaveLength(1);
            expect(ctx.presenter.vm.revisions).toEqual(updatedRevisions);
        });

        it("should not refresh when confirmation is declined", async () => {
            const initialRevisions = [createRevisionDto("abc", 2), createRevisionDto("abc", 1)];
            ctx.listRevisions.execute.mockResolvedValue(Result.ok(initialRevisions));
            ctx.confirmation.confirm.mockResolvedValue(false);

            await ctx.presenter.init("abc");

            const deleted = await ctx.presenter.deleteRevision("abc#0002");

            expect(deleted).toBe(false);
            expect(ctx.listRevisions.execute).toHaveBeenCalledTimes(1);
            expect(ctx.deleteEntryRevision.execute).not.toHaveBeenCalled();
        });

        it("should not refresh on failure", async () => {
            const initialRevisions = [createRevisionDto("abc", 2), createRevisionDto("abc", 1)];
            ctx.listRevisions.execute.mockResolvedValue(Result.ok(initialRevisions));
            ctx.confirmation.confirm.mockResolvedValue(undefined);
            ctx.deleteEntryRevision.execute.mockResolvedValue(
                Result.fail(new DomainError({ message: "fail" }))
            );

            await ctx.presenter.init("abc");

            const deleted = await ctx.presenter.deleteRevision("abc#0002");

            expect(deleted).toBe(false);
            expect(ctx.listRevisions.execute).toHaveBeenCalledTimes(1);
            expect(ctx.presenter.vm.loading).toBe(false);
        });

        it("should not refresh when the use case was cancelled (warning dismissed)", async () => {
            const initialRevisions = [createRevisionDto("abc", 2), createRevisionDto("abc", 1)];
            ctx.listRevisions.execute.mockResolvedValue(Result.ok(initialRevisions));
            ctx.confirmation.confirm.mockResolvedValue(undefined);
            ctx.deleteEntryRevision.execute.mockResolvedValue(
                Result.fail(new EntryActionCancelledError())
            );

            await ctx.presenter.init("abc");

            const deleted = await ctx.presenter.deleteRevision("abc#0002");

            expect(deleted).toBe(false);
            expect(ctx.deleteEntryRevision.execute).toHaveBeenCalledTimes(1);
            expect(ctx.listRevisions.execute).toHaveBeenCalledTimes(1);
            expect(ctx.presenter.vm.loading).toBe(false);
        });
    });

    describe("unpublishRevision", () => {
        it("reports an unpublished revision and refreshes the list", async () => {
            ctx.listRevisions.execute.mockResolvedValue(Result.ok([createRevisionDto("abc", 1)]));
            ctx.confirmation.confirm.mockResolvedValue(undefined);
            ctx.unpublishEntry.execute.mockResolvedValue(Result.ok());
            await ctx.presenter.init("abc");

            const result = await ctx.presenter.unpublishRevision("abc#0001");

            expect(result).toEqual({ unpublished: true, error: null });
            expect(ctx.listRevisions.execute).toHaveBeenCalledTimes(2);
        });

        it("reports a cancelled confirmation without an error", async () => {
            ctx.confirmation.confirm.mockResolvedValue(false);

            const result = await ctx.presenter.unpublishRevision("abc#0001");

            expect(result).toEqual({ unpublished: false, error: null });
            expect(ctx.unpublishEntry.execute).not.toHaveBeenCalled();
        });

        it("reports the message of a failed unpublish", async () => {
            ctx.confirmation.confirm.mockResolvedValue(undefined);
            ctx.unpublishEntry.execute.mockResolvedValue(
                Result.fail(new DomainError({ message: "Workflow is running." }))
            );

            const result = await ctx.presenter.unpublishRevision("abc#0001");

            expect(result).toEqual({ unpublished: false, error: "Workflow is running." });
            expect(ctx.presenter.vm.loading).toBe(false);
        });
    });

    describe("dispose", () => {
        it("should clear all state", async () => {
            const revisions = [createRevisionDto("abc", 1)];
            ctx.listRevisions.execute.mockResolvedValue(Result.ok(revisions));

            await ctx.presenter.init("abc");
            ctx.presenter.show();
            expect(ctx.presenter.vm.visible).toBe(true);
            expect(ctx.presenter.vm.revisions).toHaveLength(1);

            ctx.presenter.dispose();

            expect(ctx.presenter.vm.revisions).toEqual([]);
            expect(ctx.presenter.vm.visible).toBe(false);
            expect(ctx.presenter.vm.loading).toBe(false);
        });
    });

    describe("publish and unpublish flags", () => {
        const loadRevisions = async (
            presenter: Abstraction.Interface,
            listRevisions: TestSetup["listRevisions"]
        ) => {
            listRevisions.execute.mockResolvedValue(
                Result.ok([
                    createRevisionDto("abc", 2, "draft"),
                    createRevisionDto("abc", 1, "published")
                ])
            );
            await presenter.init("abc");
            return presenter.vm.items.map(item => ({
                version: item.revision.meta.version,
                canPublish: item.canPublish,
                canUnpublish: item.canUnpublish
            }));
        };

        it("offers Publish on an unpublished revision and Unpublish on the published one with full access", async () => {
            const items = await loadRevisions(ctx.presenter, ctx.listRevisions);

            expect(items).toEqual([
                { version: 2, canPublish: true, canUnpublish: false },
                { version: 1, canPublish: false, canUnpublish: true }
            ]);
            expect(ctx.presenter.vm.items.map(item => item.revision)).toEqual(
                ctx.presenter.vm.revisions
            );
        });

        it("follows the publishing rights of the entry permission", async () => {
            const publishOnly = setup([
                { name: "cms.contentEntry", rwd: "rwd", pw: "p" } as Identity.Permission
            ]);

            const items = await loadRevisions(publishOnly.presenter, publishOnly.listRevisions);

            expect(items).toEqual([
                { version: 2, canPublish: true, canUnpublish: false },
                { version: 1, canPublish: false, canUnpublish: false }
            ]);
        });

        it("offers neither without publishing rights", async () => {
            const noRights = setup([
                { name: "cms.contentEntry", rwd: "rwd" } as Identity.Permission
            ]);

            const items = await loadRevisions(noRights.presenter, noRights.listRevisions);

            expect(items).toEqual([
                { version: 2, canPublish: false, canUnpublish: false },
                { version: 1, canPublish: false, canUnpublish: false }
            ]);
        });

        it("scopes the rights to the model of the entry", async () => {
            const otherModel = setup([
                { name: "cms.contentEntry", rwd: "rwd", pw: "pu", _src: "role-1" },
                { name: "cms.contentModel", models: ["anotherModel"], _src: "role-1" }
            ] as Identity.Permission[]);

            const items = await loadRevisions(otherModel.presenter, otherModel.listRevisions);

            expect(items.every(item => !item.canPublish && !item.canUnpublish)).toBe(true);
        });
    });
});
