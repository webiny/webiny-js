import { makeAutoObservable } from "mobx";
import { RevisionListPresenter } from "@webiny/app-website-builder/presentation/pages/RevisionList/abstractions.js";
import type { IRevisionListPresenterInit } from "@webiny/app-website-builder/presentation/pages/RevisionList/abstractions.js";
import type { IRevisionListVm } from "@webiny/app-website-builder/presentation/pages/RevisionList/abstractions.js";
import { WbPageReview } from "~/admin/features/editorReview/abstractions.js";

class RevisionListPresenterWithWorkflows implements RevisionListPresenter.Interface {
    public constructor(
        private session: WbPageReview.Interface,
        private decoratee: RevisionListPresenter.Interface
    ) {
        makeAutoObservable<this, "session" | "decoratee">(this, {
            session: false,
            decoratee: false
        });
    }

    public get vm(): IRevisionListVm {
        const vm = this.decoratee.vm;
        const noWorkflow = this.session.presenter.vm.status === "noWorkflow";

        return {
            ...vm,
            revisions: vm.revisions.map(item => {
                return {
                    ...item,
                    canPublish: item.canPublish && noWorkflow
                };
            })
        };
    }

    public init(params: IRevisionListPresenterInit): void {
        this.decoratee.init(params);
    }
}

export const RevisionListPresenterDecorator = RevisionListPresenter.createDecorator({
    decorator: RevisionListPresenterWithWorkflows,
    dependencies: [WbPageReview]
});
