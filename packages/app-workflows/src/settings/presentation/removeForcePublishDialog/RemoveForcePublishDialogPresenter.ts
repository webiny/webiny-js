import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { WorkflowEditorToasts } from "~/editor/toasts/abstractions.js";
import type { WorkflowSettings } from "~/settings/domain/types.js";
import type { ForcePublishSource } from "~/settings/presentation/forcePublishPage/ForcePublishSource.js";
import { getSettingsSaveError } from "~/settings/presentation/userNames/getSettingsSaveError.js";
import { UpdateWorkflowSettingsUseCase } from "~/settings/useCases/updateWorkflowSettings/abstractions.js";
import { RemoveForcePublishDialogPresenter as Abstraction } from "./abstractions.js";
import type { RemoveForcePublishDialogInitParams } from "./abstractions.js";

const TITLE = "Remove force publish?";
const DELETED_USER_BODY = "This user no longer exists, so removing the row changes nothing else.";
const REMOVED_TOAST = "Force publish removed";

const formatBody = (name: string, appLabel: string): string => {
    return `${name} can no longer force publish in ${appLabel}. Reviews they already force published stay as they are.`;
};

/*
 * The Remove dialog of the Force publish page: sends the page's last-loaded list without the row
 * and hands the server's record back; on failure the row stays and the alert shows.
 */
class RemoveForcePublishDialogPresenterImpl implements Abstraction.Interface {
    private source: ForcePublishSource | null = null;
    private userId: string | null = null;
    private app: string | null = null;
    private alert: string | null = null;
    private removing = false;
    // Every init and dispose starts a new run; a remove of an older run touches nothing.
    private runToken = 0;

    constructor(
        private updateWorkflowSettingsUseCase: UpdateWorkflowSettingsUseCase.Interface,
        private toasts: WorkflowEditorToasts.Interface
    ) {
        makeAutoObservable<
            RemoveForcePublishDialogPresenterImpl,
            "updateWorkflowSettingsUseCase" | "toasts" | "source" | "runToken"
        >(this, {
            updateWorkflowSettingsUseCase: false,
            toasts: false,
            source: observableRef,
            runToken: false
        });
    }

    get vm(): Abstraction.ViewModel {
        return {
            title: TITLE,
            body: this.buildBody(),
            alert: this.alert,
            removing: this.removing
        };
    }

    init(params: RemoveForcePublishDialogInitParams): void {
        this.dispose();
        this.source = params.source;
        this.userId = params.userId;
        this.app = params.app;
    }

    async confirm(): Promise<void> {
        const source = this.source;
        const userId = this.userId;
        const app = this.app;
        if (source === null || userId === null || app === null || this.removing) {
            return;
        }
        // The next confirm clears the alert.
        this.alert = null;
        // The whole list from the last load without this row (D106).
        const publishingOverrides = source
            .getOverrides()
            .filter(item => !(item.userId === userId && item.app === app));
        const token = this.runToken;
        this.removing = true;

        let saved: WorkflowSettings;
        try {
            saved = await this.updateWorkflowSettingsUseCase.execute({ publishingOverrides });
        } catch (error) {
            if (token === this.runToken) {
                // The dialog stays open and the row stays in the list.
                this.removing = false;
                this.alert = getSettingsSaveError(error);
            }
            return;
        }
        if (token !== this.runToken) {
            return;
        }
        this.removing = false;
        this.toasts.success(REMOVED_TOAST);
        source.applySaved({ settings: saved, user: null });
        source.closeDialog();
    }

    cancel(): void {
        // Cancel, Close and Escape do nothing while removing.
        if (this.removing) {
            return;
        }
        const source = this.source;
        if (source === null) {
            return;
        }
        source.closeDialog();
    }

    dispose(): void {
        this.runToken += 1;
        this.source = null;
        this.userId = null;
        this.app = null;
        this.alert = null;
        this.removing = false;
    }

    private buildBody(): string {
        const source = this.source;
        const userId = this.userId;
        if (source === null || userId === null) {
            return "";
        }
        const name = source.getUserName(userId);
        if (name.state === "deleted") {
            return DELETED_USER_BODY;
        }
        // An app nobody registers shows its raw id.
        const app = source.getApps().find(item => item.id === this.app);
        const appLabel = app === undefined ? (this.app ?? "") : app.label;
        return formatBody(name.label, appLabel);
    }
}

export const RemoveForcePublishDialogPresenter = Abstraction.createImplementation({
    implementation: RemoveForcePublishDialogPresenterImpl,
    dependencies: [UpdateWorkflowSettingsUseCase, WorkflowEditorToasts]
});
