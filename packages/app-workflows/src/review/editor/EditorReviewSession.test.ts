import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { ReviewWorkflowNotFoundError } from "~/domain/review/errors.js";
import { TargetReviewNotFoundError } from "~/domain/review/errors.js";
import { createAbstraction } from "@webiny/feature/admin";
import { EventPublisher } from "@webiny/app/features/eventPublisher/abstractions.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { ReviewActivity } from "~/review/activity/abstractions.js";
import { PublishingOverridesRepository } from "~/review/publishingOverrides/repository/abstractions.js";
import { createFakePublishingOverridesRepository } from "~/review/testing/FakePublishingOverridesRepository.js";
import { TargetReviewPresenter } from "~/review/presentation/targetReview/abstractions.js";
import { TargetReviewPresenterFeature } from "~/review/presentation/targetReview/feature.js";
import { EditorReviewSession } from "./EditorReviewSession.js";
import type { IEditorReviewSession } from "./abstractions.js";
import { TARGET } from "~/review/testing/reviewTarget.js";
import { createFakeActivity } from "~/review/testing/fakeReviewActivity.js";
import { createWorkflow } from "~/review/testing/createWorkflow.js";
import { GetBoundWorkflowUseCase } from "~/review/useCases/getBoundWorkflow/abstractions.js";
import { GetTargetReviewUseCase } from "~/review/useCases/getTargetReview/abstractions.js";

/**
 * Two apps, each with its own session token, in one container (A83, A77): each subclasses the
 * shared session once, as the app packages do.
 */
const CmsEntryReview = createAbstraction<IEditorReviewSession>("Test/Cms/EntryReview");
const WbPageReview = createAbstraction<IEditorReviewSession>("Test/Wb/PageReview");

class CmsEntryReviewSessionImpl extends EditorReviewSession implements IEditorReviewSession {}
class WbPageReviewSessionImpl extends EditorReviewSession implements IEditorReviewSession {}

const CmsEntryReviewSession = CmsEntryReview.createImplementation({
    implementation: CmsEntryReviewSessionImpl,
    dependencies: [TargetReviewPresenter]
});
const WbPageReviewSession = WbPageReview.createImplementation({
    implementation: WbPageReviewSessionImpl,
    dependencies: [TargetReviewPresenter]
});

// The bound workflow per namespace: the page namespace has none (R347 routes it by namespace).
const readBoundWorkflow = async (
    params: GetBoundWorkflowUseCase.Params
): GetBoundWorkflowUseCase.Return => {
    if (params.namespace === "wb.page") {
        return Result.fail(new ReviewWorkflowNotFoundError({ model: params.namespace }));
    }
    return Result.ok(createWorkflow());
};

const createContainer = () => {
    const container = new Container();
    const getBoundWorkflow = {
        execute: vi.fn<GetBoundWorkflowUseCase.Interface["execute"]>(readBoundWorkflow)
    };
    const getTargetReview = {
        execute: vi
            .fn<GetTargetReviewUseCase.Interface["execute"]>()
            .mockResolvedValue(Result.fail(new TargetReviewNotFoundError(TARGET)))
    };
    container.registerInstance(GetBoundWorkflowUseCase, getBoundWorkflow);
    container.registerInstance(GetTargetReviewUseCase, getTargetReview);
    container.registerInstance(EventPublisher, { publish: vi.fn().mockResolvedValue(undefined) });
    container.registerInstance(ReviewActivity, createFakeActivity());
    container.registerInstance(
        PublishingOverridesRepository,
        createFakePublishingOverridesRepository()
    );
    container.registerInstance(IdentityContext, {
        getIdentity: () => ({ teams: [] })
    } as unknown as IdentityContext.Interface);
    TargetReviewPresenterFeature.register(container);
    container.register(CmsEntryReviewSession).inSingletonScope();
    container.register(WbPageReviewSession).inSingletonScope();
    return { container, getBoundWorkflow };
};

describe("EditorReviewSession", () => {
    it("holds the presenter it was constructed with", () => {
        const presenter = { vm: {} } as never;

        const session = new EditorReviewSession(presenter);

        expect(session.presenter).toBe(presenter);
        expect(Object.keys(session)).toEqual(["presenter"]);
    });

    it("is a plain class: it carries no DI metadata of its own", () => {
        const container = new Container();
        expect(() => container.resolve(EditorReviewSession as never)).toThrow();
    });

    it("gives two apps two sessions with two presenters over the injected use cases (R347, Review Focus 1)", async () => {
        const { container, getBoundWorkflow } = createContainer();

        const cms = container.resolve(CmsEntryReview);
        const wb = container.resolve(WbPageReview);

        expect(cms).not.toBe(wb);
        expect(cms.presenter).not.toBe(wb.presenter);

        await cms.presenter.init({
            target: TARGET,
            targetTitle: "Spring campaign",
            canRequest: true,
            isPublished: false,
            isUnpublished: false,
            contentReloader: null,
            unsavedChanges: null
        });
        await wb.presenter.init({
            target: { namespace: "wb.page", targetRevisionId: "page-1#0001" },
            targetTitle: "Home",
            canRequest: true,
            isPublished: false,
            isUnpublished: false,
            contentReloader: null,
            unsavedChanges: null
        });

        expect(cms.presenter.vm.status).toBe("none");
        expect(wb.presenter.vm.status).toBe("noWorkflow");
        expect(getBoundWorkflow.execute).toHaveBeenCalledWith({ namespace: "cms.article" });
        expect(getBoundWorkflow.execute).toHaveBeenCalledWith({ namespace: "wb.page" });
    });
});
