// @vitest-environment jsdom
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { RevisionListPresenter } from "@webiny/app-website-builder/presentation/pages/RevisionList/abstractions.js";
import type { IRevisionListVm } from "@webiny/app-website-builder/presentation/pages/RevisionList/abstractions.js";
import type { PageRevision } from "@webiny/app-website-builder/domain/PageRevision/index.js";
import { WbPageReview } from "~/admin/features/editorReview/abstractions.js";
import { createFakeSession } from "~/admin/testing/createFakeSession.js";
import type { FakeReviewKind } from "~/admin/testing/createFakeVm.js";
import { RevisionListPresenterDecorator } from "./RevisionListPresenterDecorator.js";
import { RevisionListWorkflowsFeature } from "./feature.js";

const initCalls: RevisionListPresenter.Init[] = [];

class FakeRevisionListPresenter implements RevisionListPresenter.Interface {
    public get vm(): IRevisionListVm {
        return {
            revisions: [
                {
                    revision: { id: "page-1#0001" } as PageRevision,
                    canCreateFrom: true,
                    canEdit: true,
                    canPublish: true,
                    canUnpublish: false,
                    canDelete: true
                },
                {
                    revision: { id: "page-1#0002" } as PageRevision,
                    canCreateFrom: true,
                    canEdit: true,
                    canPublish: false,
                    canUnpublish: true,
                    canDelete: true
                }
            ],
            isLoading: false,
            isMutating: false,
            isEmpty: false
        };
    }

    public init(params: RevisionListPresenter.Init): void {
        initCalls.push(params);
    }
}

const FakePresenter = RevisionListPresenter.createImplementation({
    implementation: FakeRevisionListPresenter,
    dependencies: []
});

const registerDecorator = (container: Container): void => {
    container.registerDecorator(RevisionListPresenterDecorator);
};

const createPresenter = (
    kind: FakeReviewKind,
    register: (container: Container) => void = registerDecorator
) => {
    const handle = createFakeSession(kind);
    const container = new Container();
    container.registerInstance(WbPageReview, handle.session);
    container.register(FakePresenter).inSingletonScope();
    register(container);
    return { ...handle, presenter: container.resolve(RevisionListPresenter) };
};

describe("RevisionListPresenterDecorator", () => {
    beforeEach(() => {
        initCalls.length = 0;
    });

    it("keeps the base Publish when the page's namespace has no workflow", () => {
        const { presenter } = createPresenter("noWorkflow");

        expect(presenter.vm.revisions.map(item => item.canPublish)).toEqual([true, false]);
    });

    const hidden: FakeReviewKind[] = [
        "loading",
        "failed",
        "none",
        "inProgress",
        "approved",
        "rejected"
    ];
    it.each(hidden)("hides Publish while the review state is %s", kind => {
        const { presenter } = createPresenter(kind);

        expect(presenter.vm.revisions.map(item => item.canPublish)).toEqual([false, false]);
        expect(presenter.vm.revisions.map(item => item.canUnpublish)).toEqual([false, true]);
    });

    it("is registered by the revision list workflows feature", () => {
        const { presenter } = createPresenter("none", container => {
            RevisionListWorkflowsFeature.register(container);
        });

        expect(presenter.vm.revisions.map(item => item.canPublish)).toEqual([false, false]);
    });

    it("follows the review state as it changes", () => {
        const { presenter, setKind } = createPresenter("loading");
        expect(presenter.vm.revisions[0].canPublish).toBe(false);

        setKind("noWorkflow");

        expect(presenter.vm.revisions[0].canPublish).toBe(true);
    });

    it("passes init to the base presenter", () => {
        const { presenter } = createPresenter("noWorkflow");

        presenter.init({ entryId: "page-1" });

        expect(initCalls).toEqual([{ entryId: "page-1" }]);
    });
});
