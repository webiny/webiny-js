import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { runInAction } from "mobx";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DuplicateMenuGroupUseCase } from "~/admin/features/DuplicateMenuGroup/abstractions/index.js";
import { IdentifierAlert } from "~/admin/presentation/IdentifierCheck/IdentifierAlert.js";
import { IdentifierCheck } from "~/admin/presentation/IdentifierCheck/IdentifierCheck.js";
import { IdentifierFeedback } from "~/admin/presentation/IdentifierCheck/IdentifierFeedback.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import { DuplicateMenuPresenter as Abstraction } from "./abstractions.js";
import type { DuplicateMenuOpenInput } from "./abstractions.js";
import type { DuplicateMenuVm } from "./abstractions.js";

const DUPLICATING_CODE = "NavigationMenus/Menu/Duplicating";

class DuplicateMenuPresenterImpl implements Abstraction.Interface {
    private isOpen = false;
    private menuId = "";
    private title = "";
    private duplicating = false;
    private error: string | null = null;
    private readonly identifierCheck: IdentifierCheck;

    constructor(
        checkMenuSlug: CheckMenuSlugUseCase.Interface,
        private readonly duplicateMenuGroup: DuplicateMenuGroupUseCase.Interface
    ) {
        this.identifierCheck = new IdentifierCheck(checkMenuSlug);
        makeAutoObservable<DuplicateMenuPresenterImpl, "duplicateMenuGroup" | "identifierCheck">(
            this,
            {
                vm: computed,
                duplicateMenuGroup: false,
                identifierCheck: false
            }
        );
    }

    get vm(): DuplicateMenuVm {
        const state = this.identifierCheck.state;
        const feedback = IdentifierFeedback.from(state, undefined);
        const alert = IdentifierAlert.from(this.error, state);
        return {
            open: this.isOpen,
            title: this.title,
            newMenuTitle: this.title.trim(),
            identifier: this.identifierCheck.value,
            identifierState: state,
            identifierFeedback: feedback.toVm(),
            duplicating: this.duplicating,
            error: this.error,
            alert: alert.message,
            canSubmit:
                this.identifierCheck.available && this.title.trim().length > 0 && !this.duplicating
        };
    }

    open(input: DuplicateMenuOpenInput): void {
        this.identifierCheck.reset("", null, null);
        this.menuId = input.menuId;
        this.duplicating = false;
        this.error = null;
        this.isOpen = true;
        this.setTitle(`${input.title} (copy)`);
    }

    close(): void {
        // A close while duplicating is ignored: the write is in flight.
        if (this.duplicating) {
            return;
        }
        this.identifierCheck.reset("", null, null);
        this.identifierCheck.dispose();
        this.title = "";
        this.error = null;
        this.isOpen = false;
    }

    setTitle(title: string): void {
        this.title = title;
        this.identifierCheck.followTitle(title);
    }

    setIdentifier(value: string): void {
        this.identifierCheck.set(value);
    }

    async submit(): Promise<MenuGroupData | null> {
        if (!this.vm.canSubmit) {
            return null;
        }
        this.duplicating = true;
        this.error = null;

        const result = await this.duplicateMenuGroup.execute({
            menuId: this.menuId,
            slug: this.identifierCheck.value,
            title: this.title.trim()
        });
        if (result.isFail()) {
            const error = result.error;
            runInAction(() => {
                this.duplicating = false;
                if (error.is("NavigationMenus/MenuGroup/SlugTaken")) {
                    this.identifierCheck.recheck();
                    return;
                }
                if (error.is(DUPLICATING_CODE)) {
                    this.error = SHARED_REASONS.duplicating;
                    return;
                }
                this.error = error.message;
            });
            return null;
        }
        const group = result.value;
        runInAction(() => {
            this.duplicating = false;
            this.close();
        });
        return group;
    }

    /** The host went away: the dialog closes. */
    dispose(): void {
        this.identifierCheck.dispose();
        this.error = null;
        this.isOpen = false;
    }
}

export const DuplicateMenuPresenter = Abstraction.createImplementation({
    implementation: DuplicateMenuPresenterImpl,
    dependencies: [CheckMenuSlugUseCase, DuplicateMenuGroupUseCase]
});
