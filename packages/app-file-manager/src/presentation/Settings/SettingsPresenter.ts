import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { computed } from "mobx";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFormModel } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFormVM } from "@webiny/app-admin/features/formModel/abstractions.js";
import { GetSettingsRepository } from "../../features/settings/abstractions.js";
import type { FmSettings } from "../../features/shared/types.js";

/**
 * The form holds only a custom file delivery URL. When the prefix in effect is the default, the
 * field is left empty (the default shows as its placeholder), so saving the form untouched keeps
 * following the API's public URL instead of pinning today's.
 */
const toFormData = (settings: FmSettings) => {
    const isCustomSrcPrefix = settings.srcPrefix !== settings.defaultSrcPrefix;
    return {
        uploadMinFileSize: settings.uploadMinFileSize,
        uploadMaxFileSize: settings.uploadMaxFileSize,
        srcPrefix: isCustomSrcPrefix ? settings.srcPrefix : ""
    };
};

// What the form submits. A cleared text field can come back as `undefined` or `null`.
interface SettingsFormData {
    uploadMinFileSize: string;
    uploadMaxFileSize: string;
    srcPrefix?: string | null;
}

export interface ISettingsViewModel {
    loading: boolean;
    saving: boolean;
    form: IFormVM;
}

export interface ISettingsPresenter {
    vm: ISettingsViewModel;
    /** Rejects with the repository's error when the settings can't be loaded. */
    load(): Promise<void>;
    /** Resolves `false` when the form is invalid; rejects with the repository's error on failure. */
    save(): Promise<boolean>;
}

class SettingsPresenterImpl implements ISettingsPresenter {
    private loading = false;
    private saving = false;
    private form: IFormModel;

    constructor(
        private settingsRepository: GetSettingsRepository.Interface,
        private formModelFactory: FormModelFactory.Interface
    ) {
        this.form = this.buildForm();
        makeAutoObservable(this, { vm: computed });
    }

    get vm(): ISettingsViewModel {
        return {
            loading: this.loading,
            saving: this.saving,
            form: this.form.vm
        };
    }

    async load(): Promise<void> {
        runInAction(() => {
            this.loading = true;
        });

        try {
            const result = await this.settingsRepository.execute();
            // `load()` rejects on failure, as it did before the repository returned a `Result`.
            if (result.isFail()) {
                throw result.error;
            }
            const settings = result.value;
            runInAction(() => {
                const formData = toFormData(settings);
                this.form = this.buildForm(settings.defaultSrcPrefix);
                this.form.setData(formData);
            });
        } finally {
            runInAction(() => {
                this.loading = false;
            });
        }
    }

    async save(): Promise<boolean> {
        const data = await this.form.submit<SettingsFormData>();
        if (!data) {
            return false;
        }

        runInAction(() => {
            this.saving = true;
        });

        try {
            const srcPrefix = data.srcPrefix ?? "";
            const result = await this.settingsRepository.save({
                uploadMinFileSize: data.uploadMinFileSize,
                uploadMaxFileSize: data.uploadMaxFileSize,
                srcPrefix
            });
            // `save()` rejects on failure, as it did before the repository returned a `Result`.
            if (result.isFail()) {
                throw result.error;
            }
            const formData = toFormData(result.value);
            runInAction(() => {
                this.form.setData(formData);
            });
            return true;
        } finally {
            runInAction(() => {
                this.saving = false;
            });
        }
    }

    private buildForm(defaultSrcPrefix = ""): IFormModel {
        return this.formModelFactory.create({
            fields: fields => ({
                uploadMinFileSize: fields
                    .text()
                    .label("Minimum file upload size")
                    .placeholder("e.g. 0"),
                uploadMaxFileSize: fields
                    .text()
                    .label("Maximum file upload size")
                    .placeholder("e.g. 26214400"),
                srcPrefix: fields
                    .text()
                    .label("File delivery URL")
                    .placeholder(defaultSrcPrefix)
                    .description(
                        "Leave empty to serve files from the API's own URL. Set it only when files are served from another domain, such as a CDN."
                    )
            }),
            layout: layout => [
                layout.row("uploadMinFileSize"),
                layout.row("uploadMaxFileSize"),
                layout.row("srcPrefix")
            ]
        });
    }
}

// Export a factory function for creating the presenter.
export function createSettingsPresenter(
    settingsRepository: GetSettingsRepository.Interface,
    formModelFactory: FormModelFactory.Interface
): ISettingsPresenter {
    return new SettingsPresenterImpl(settingsRepository, formModelFactory);
}
