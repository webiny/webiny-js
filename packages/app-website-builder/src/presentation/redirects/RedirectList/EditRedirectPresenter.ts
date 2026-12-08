import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { computed } from "mobx";
import { FormModelFactory } from "@webiny/app-admin";
import type { IFormModel } from "@webiny/app-admin/features/formModel/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { UpdateRedirectUseCase } from "~/features/redirects/updateRedirect/abstractions.js";
import { GetRedirectUseCase } from "~/features/redirects/getRedirect/abstractions.js";
import type { RedirectDto } from "~/domain/Redirect/RedirectDto.js";
import { EditRedirectPresenter as Abstraction } from "./abstractions.js";
import { type IEditRedirectPresenter } from "./abstractions.js";
import { type IEditRedirectViewModel } from "./abstractions.js";

class EditRedirectPresenterImpl implements IEditRedirectPresenter {
    private _redirect: RedirectDto | null = null;
    private _loading: string | null = null;
    private _form: IFormModel;

    constructor(
        private updateRedirectUseCase: UpdateRedirectUseCase.Interface,
        private getRedirectUseCase: GetRedirectUseCase.Interface,
        private formModelFactory: FormModelFactory.Interface,
        private notifications: Notifications.Interface
    ) {
        this._form = this.buildForm();
        makeAutoObservable(this, { vm: computed });
    }

    get vm(): IEditRedirectViewModel {
        return {
            redirect: this._redirect,
            loading: this._loading,
            form: this._form.vm
        };
    }

    async loadRedirect(redirectId: string): Promise<void> {
        // The redirect is read from the list's cache, so there is nothing to wait for. A redirect
        // that isn't there leaves the dialog without one, as before.
        const result = this.getRedirectUseCase.execute({ id: redirectId });
        const redirect = result.isOk() ? result.value : null;

        runInAction(() => {
            this._redirect = redirect;
            this._form = this.buildForm();
            this._loading = null;
            if (redirect) {
                this._form.setData({
                    redirectFrom: redirect.redirectFrom,
                    redirectTo: redirect.redirectTo,
                    redirectType: redirect.redirectType,
                    isEnabled: redirect.isEnabled
                });
            }
        });
    }

    async save(): Promise<boolean> {
        if (!this._redirect) {
            return false;
        }

        const data = await this._form.submit<{
            redirectFrom: string;
            redirectTo: string;
            redirectType: string;
            isEnabled: boolean;
        }>();

        if (!data) {
            return false;
        }

        runInAction(() => {
            this._loading = "Saving changes...";
        });

        const result = await this.updateRedirectUseCase.execute({
            id: this._redirect.id,
            redirectFrom: data.redirectFrom,
            redirectTo: data.redirectTo,
            redirectType: data.redirectType,
            isEnabled: data.isEnabled ?? false
        });

        runInAction(() => {
            this._loading = null;
        });

        if (result.isFail()) {
            // The dialog stays open, so the user can correct the redirect and try again.
            this.notifications.error({
                title: "Could not save the redirect.",
                description: result.error.message
            });
            return false;
        }

        return true;
    }

    private buildForm(): IFormModel {
        return this.formModelFactory.create({
            fields: fields => ({
                redirectFrom: fields
                    .text()
                    .label("Redirect From")
                    .required("This field is required"),
                redirectTo: fields.text().label("Redirect To").required("This field is required"),
                redirectType: fields
                    .text()
                    .label("Redirect Type")
                    .required("This field is required")
                    .defaultValue("permanent")
                    .options([
                        { label: "Permanent", value: "permanent" },
                        { label: "Temporary", value: "temporary" }
                    ]),
                isEnabled: fields.boolean().label("Is Enabled?")
            }),
            layout: layout => [
                layout.row("redirectFrom"),
                layout.row("redirectTo"),
                layout.row("redirectType"),
                layout.row("isEnabled")
            ]
        });
    }
}

export const EditRedirectPresenter = Abstraction.createImplementation({
    implementation: EditRedirectPresenterImpl,
    dependencies: [UpdateRedirectUseCase, GetRedirectUseCase, FormModelFactory, Notifications]
});
