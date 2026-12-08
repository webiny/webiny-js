import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { computed } from "mobx";
import { FeatureFlagsService } from "@webiny/app-admin/features/featureFlags/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { FileDetailsPresenter as Abstraction } from "./abstractions.js";
import { type IFileDetailsPresenter } from "./abstractions.js";
import { type IFileDetailsViewModel } from "./abstractions.js";
import { GetFileUseCase } from "../../features/getFile/abstractions.js";
import { UpdateFileUseCase } from "../../features/updateFile/abstractions.js";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFormModel } from "@webiny/app-admin/features/formModel/abstractions.js";
import { FileManagerPermissions } from "../../features/permissions/abstractions.js";
import { GetSettingsRepository } from "../../features/settings/abstractions.js";
import type { FmFile } from "../../features/shared/types.js";
import type { UpdateFileData } from "../../features/updateFile/abstractions.js";

class FileDetailsPresenterImpl implements IFileDetailsPresenter {
    private file: FmFile | null = null;
    private loading: string | null = null;
    private form: IFormModel;

    constructor(
        private getFileUseCase: GetFileUseCase.Interface,
        private updateFileUseCase: UpdateFileUseCase.Interface,
        private formModelFactory: FormModelFactory.Interface,
        private permissions: FileManagerPermissions.Interface,
        private settingsRepository: GetSettingsRepository.Interface,
        private featureFlagsService: FeatureFlagsService.Interface,
        private notifications: Notifications.Interface
    ) {
        // Build an empty form initially.
        this.form = this.buildForm();

        makeAutoObservable(this, { vm: computed });
    }

    get vm(): IFileDetailsViewModel {
        return {
            file: this.file,
            loading: this.loading,
            form: this.form.vm,
            previewUrl: this.buildPreviewUrl(),
            permissions: {
                canEdit: this.permissions.canEdit("file", this.file ?? undefined),
                canDelete: this.permissions.canDelete("file", this.file ?? undefined)
            }
        };
    }

    async loadFile(id: string): Promise<void> {
        runInAction(() => {
            this.loading = "Loading file...";
        });

        try {
            const result = await this.getFileUseCase.execute({ id });
            if (result.isFail()) {
                return;
            }

            const file = result.value;
            runInAction(() => {
                this.file = file;
                this.form = this.buildForm();

                const formData: Record<string, unknown> = {
                    name: file.name ?? "",
                    description: file.description ?? "",
                    tags: file.tags ?? []
                };

                if (this.canUsePrivateFiles()) {
                    formData.accessControl = file.accessControl?.type ?? "public";
                }

                this.form.setData(formData);

                if (!this.permissions.canEdit("file", file)) {
                    this.form.field("name").setDisabled(true);
                    this.form.field("description").setDisabled(true);
                    this.form.field("tags").setDisabled(true);
                    if (this.canUsePrivateFiles()) {
                        this.form.field("accessControl").setDisabled(true);
                    }
                }
            });
        } finally {
            runInAction(() => {
                this.loading = null;
            });
        }
    }

    setFile(file: FmFile): void {
        runInAction(() => {
            this.file = file;
        });
    }

    async saveFile(): Promise<boolean> {
        if (!this.file) {
            return false;
        }

        const data = await this.form.submit();
        if (!data) {
            return false;
        }

        runInAction(() => {
            this.loading = "Saving changes...";
        });

        try {
            const updateData: UpdateFileData = {
                name: data.name as string,
                description: data.description as string,
                tags: data.tags as string[]
            };

            if (this.canUsePrivateFiles()) {
                updateData.accessControl = {
                    type: data.accessControl as "public" | "private-authenticated"
                };
            }

            const result = await this.updateFileUseCase.execute({
                id: this.file.id,
                data: updateData
            });

            if (result.isFail()) {
                this.notifications.error({ title: result.error.message });
                return false;
            }

            return true;
        } finally {
            runInAction(() => {
                this.loading = null;
            });
        }
    }

    private buildForm(): IFormModel {
        return this.formModelFactory.create({
            fields: fields => {
                const fieldDefs: Record<string, any> = {
                    name: fields.text().label("Name").required().placeholder("Enter name"),
                    description: fields
                        .text()
                        .label("Description")
                        .renderer("textarea")
                        .placeholder("Enter description"),
                    tags: fields
                        .text()
                        .label("Tags")
                        .list()
                        .renderer("tags")
                        .placeholder("Add tags")
                };

                if (this.canUsePrivateFiles()) {
                    fieldDefs.accessControl = fields
                        .text()
                        .label("Access Control")
                        .help("Control who can access this file.")
                        .options([
                            { label: "Public", value: "public" },
                            {
                                label: "Private (Authenticated)",
                                value: "private-authenticated"
                            }
                        ])
                        .defaultValue("public");
                }

                return fieldDefs;
            },
            layout: layout => {
                const rows = [layout.row("name"), layout.row("description"), layout.row("tags")];

                if (this.canUsePrivateFiles()) {
                    rows.push(layout.row("accessControl"));
                }

                return rows;
            }
        });
    }

    private canUsePrivateFiles(): boolean {
        return this.featureFlagsService
            .getFlags()
            .isEnabled("advancedAccessControlLayer.privateFiles");
    }

    private buildPreviewUrl(): string | null {
        if (!this.file?.key) {
            return null;
        }
        const srcPrefix = this.settingsRepository.settings?.srcPrefix ?? "";
        return `${srcPrefix}${this.file.key}`;
    }
}

export const FileDetailsPresenter = Abstraction.createImplementation({
    implementation: FileDetailsPresenterImpl,
    dependencies: [
        GetFileUseCase,
        UpdateFileUseCase,
        FormModelFactory,
        FileManagerPermissions,
        GetSettingsRepository,
        FeatureFlagsService,
        Notifications
    ]
});
