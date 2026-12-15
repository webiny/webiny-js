import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { runInAction } from "mobx";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DetachMenuCopyUseCase } from "~/admin/features/DetachMenuCopy/abstractions/index.js";
import { IdentifierAlert } from "~/admin/presentation/IdentifierCheck/IdentifierAlert.js";
import { IdentifierCheck } from "~/admin/presentation/IdentifierCheck/IdentifierCheck.js";
import { IdentifierFeedback } from "~/admin/presentation/IdentifierCheck/IdentifierFeedback.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import { DetachCopyPresenter as Abstraction } from "./abstractions.js";
import type { DetachCopyOpenInput } from "./abstractions.js";
import type { DetachCopyVm } from "./abstractions.js";

const NOT_A_COPY = "This menu is no longer a copy.";
const DUPLICATING_CODE = "NavigationMenus/Menu/Duplicating";

class DetachCopyPresenterImpl implements Abstraction.Interface {
    private isOpen = false;
    private menuId = "";
    private menuTitle = "";
    private languageLabel = "";
    private detaching = false;
    private error: string | null = null;
    private onClosed: ((detached: boolean) => void) | null = null;
    private readonly identifierCheck: IdentifierCheck;

    constructor(
        checkMenuSlug: CheckMenuSlugUseCase.Interface,
        private readonly detachMenuCopy: DetachMenuCopyUseCase.Interface
    ) {
        this.identifierCheck = new IdentifierCheck(checkMenuSlug);
        makeAutoObservable<
            DetachCopyPresenterImpl,
            "detachMenuCopy" | "identifierCheck" | "onClosed"
        >(this, {
            vm: computed,
            detachMenuCopy: false,
            identifierCheck: false,
            onClosed: false
        });
    }

    get vm(): DetachCopyVm {
        const label = this.languageLabel;
        const state = this.identifierCheck.state;
        const feedback = IdentifierFeedback.from(state, undefined);
        const alert = IdentifierAlert.from(this.error, state);
        return {
            open: this.isOpen,
            title: `Detach ${label} copy?`,
            body: `${this.menuTitle} (${label}) becomes its own menu under the identifier below. It stops syncing with the original. This can't be undone.`,
            identifier: this.identifierCheck.value,
            identifierState: state,
            identifierFeedback: feedback.toVm(),
            detaching: this.detaching,
            error: this.error,
            alert: alert.message,
            canSubmit: this.identifierCheck.available && !this.detaching
        };
    }

    open(input: DetachCopyOpenInput): void {
        this.identifierCheck.reset("", null, null);
        this.menuId = input.menuId;
        this.menuTitle = input.title;
        this.languageLabel = input.languageLabel;
        this.onClosed = input.onClosed ?? null;
        this.detaching = false;
        this.error = null;
        this.isOpen = true;
    }

    close(): void {
        // A close while detaching is ignored: the write is in flight.
        if (this.detaching) {
            return;
        }
        this.finish(false);
    }

    setIdentifier(value: string): void {
        this.identifierCheck.set(value);
    }

    async submit(): Promise<boolean> {
        if (!this.vm.canSubmit) {
            return false;
        }
        this.detaching = true;
        this.error = null;

        const result = await this.detachMenuCopy.execute(this.menuId, this.identifierCheck.value);
        if (result.isFail()) {
            const error = result.error;
            runInAction(() => {
                this.detaching = false;
                if (error.is("NavigationMenus/MenuGroup/SlugTaken")) {
                    this.identifierCheck.recheck();
                    return;
                }
                if (error.is(DUPLICATING_CODE)) {
                    this.error = SHARED_REASONS.duplicating;
                    return;
                }
                this.error = error.is("NavigationMenus/Menu/NotACopy") ? NOT_A_COPY : error.message;
            });
            return false;
        }
        runInAction(() => {
            this.detaching = false;
            this.finish(true);
        });
        return true;
    }

    /** The host went away: the dialog closes without telling its `onClosed` (a stale return). */
    dispose(): void {
        this.identifierCheck.dispose();
        this.onClosed = null;
        this.error = null;
        this.isOpen = false;
    }

    private finish(detached: boolean): void {
        const onClosed = this.onClosed;
        this.onClosed = null;
        this.identifierCheck.reset("", null, null);
        this.identifierCheck.dispose();
        this.error = null;
        this.isOpen = false;
        onClosed?.(detached);
    }
}

export const DetachCopyPresenter = Abstraction.createImplementation({
    implementation: DetachCopyPresenterImpl,
    dependencies: [CheckMenuSlugUseCase, DetachMenuCopyUseCase]
});
