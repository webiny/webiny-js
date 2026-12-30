import { makeAutoObservable, runInAction, computed } from "mobx";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFormModel, IRowNodeVM } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { CmsModel } from "~/types.js";
import { ListModelGroupsUseCase } from "~/features/modelGroup/listModelGroups/abstractions.js";
import { ListModelsUseCase } from "~/features/model/listModels/abstractions.js";
import { CreateModelUseCase } from "~/features/model/createModel/abstractions.js";
import { ModelGroupsCache } from "~/features/modelGroup/abstractions.js";
import { ModelsCache } from "~/features/model/abstractions.js";
import {
    CMS_MODEL_PUBLISHING_ENABLED_TAG,
    CMS_MODEL_SINGLETON_TAG
} from "@webiny/app-headless-cms-common";
import { createApiNameSchema } from "./createApiNameSchema.js";
import { getInvalidFieldErrors } from "./getInvalidFieldErrors.js";
import {
    NewContentModelPresenter as Abstraction,
    type INewContentModelPresenter,
    type INewContentModelPresenterViewModel
} from "./abstractions.js";

class NewContentModelPresenterImpl implements INewContentModelPresenter {
    private loading = true;
    private saving = false;
    private error: string | null = null;
    private form: IFormModel;

    constructor(
        private formModelFactory: FormModelFactory.Interface,
        private listModelGroupsUseCase: ListModelGroupsUseCase.Interface,
        private listModelsUseCase: ListModelsUseCase.Interface,
        private createModelUseCase: CreateModelUseCase.Interface,
        private groupsCache: ModelGroupsCache.Interface,
        private modelsCache: ModelsCache.Interface
    ) {
        this.form = this.buildForm();
        makeAutoObservable<
            NewContentModelPresenterImpl,
            | "formModelFactory"
            | "listModelGroupsUseCase"
            | "listModelsUseCase"
            | "createModelUseCase"
            | "groupsCache"
            | "modelsCache"
        >(this, {
            formModelFactory: false,
            listModelGroupsUseCase: false,
            listModelsUseCase: false,
            createModelUseCase: false,
            groupsCache: false,
            modelsCache: false,
            vm: computed
        });
    }

    get vm(): INewContentModelPresenterViewModel {
        return {
            loading: this.loading,
            saving: this.saving,
            error: this.error,
            groups: this.groupOptions,
            models: this.modelsCache.getItems(),
            form: this.form.vm
        };
    }

    private get groupOptions() {
        return this.groupsCache.getItems().map(group => ({
            value: group.slug,
            label: group.name
        }));
    }

    async init(): Promise<void> {
        // The API name check compares against the loaded models.
        const [groupsResult, modelsResult] = await Promise.all([
            this.listModelGroupsUseCase.execute(),
            this.listModelsUseCase.execute()
        ]);

        runInAction(() => {
            this.loading = false;
            if (groupsResult.isFail()) {
                this.error = groupsResult.error.message;
                return;
            }
            if (modelsResult.isFail()) {
                this.error = modelsResult.error.message;
            }
            const groups = this.groupsCache.getItems();
            if (groups.length > 0) {
                this.form.setData({ group: groups[0].slug });
            }
        });
    }

    async save(): Promise<CmsModel | null> {
        runInAction(() => {
            this.error = null;
        });

        const data = await this.form.submit<Record<string, any>>();
        if (!data) {
            return null;
        }

        runInAction(() => {
            this.saving = true;
        });

        const tags: string[] = Array.isArray(data.tags) ? data.tags : [];
        let pluralApiName = data.pluralApiName as string;

        if (data.singleEntry) {
            tags.push(CMS_MODEL_SINGLETON_TAG);
            if (data.singleEntryPublishing) {
                tags.push(CMS_MODEL_PUBLISHING_ENABLED_TAG);
            }
            pluralApiName = `${data.singularApiName}Unused`;
        }

        const result = await this.createModelUseCase.execute({
            name: data.name as string,
            singularApiName: data.singularApiName as string,
            pluralApiName,
            group: data.group as string,
            icon: data.icon as string | undefined,
            description: data.description as string | undefined,
            defaultFields: data.defaultFields as boolean | undefined,
            tags
        });

        runInAction(() => {
            this.saving = false;
        });

        if (result.isFail()) {
            this.showError(result.error, Boolean(data.singleEntry));
            return null;
        }

        return result.value;
    }

    reset(): void {
        this.error = null;
        this.form = this.buildForm();
        const groups = this.groupsCache.getItems();
        if (groups.length > 0) {
            this.form.setData({ group: groups[0].slug });
        }
    }

    private showError(error: CreateModelUseCase.Error, singleEntry: boolean): void {
        const visibleFields = this.visibleFieldNames;
        const allInvalidFields = getInvalidFieldErrors(error);
        const hasSingularError = allInvalidFields.some(item => item.path === "singularApiName");
        /**
         * A single entry model's plural API name is derived from the singular one and hidden,
         * so its error is shown under the singular field, or dropped when that has its own.
         */
        const invalidFields = singleEntry
            ? allInvalidFields
                  .filter(item => !(item.path === "pluralApiName" && hasSingularError))
                  .map(item =>
                      item.path === "pluralApiName" ? { ...item, path: "singularApiName" } : item
                  )
            : allInvalidFields;
        const fieldErrors = invalidFields.filter(item => visibleFields.includes(item.path));
        const otherErrors = invalidFields.filter(item => !visibleFields.includes(item.path));

        runInAction(() => {
            if (fieldErrors.length > 0) {
                this.form.setErrors(fieldErrors);
            }

            if (otherErrors.length > 0) {
                this.error = otherErrors.map(item => item.message).join(" ");
                return;
            }

            if (fieldErrors.length === 0) {
                this.error = error.message || "Could not create content model.";
            }
        });
    }

    private get visibleFieldNames(): string[] {
        const rows = this.form.vm.layout as IRowNodeVM[];
        return rows.flatMap(row => row.fields).map(field => field.name);
    }

    private buildForm(): IFormModel {
        return this.formModelFactory.create({
            fields: fields => ({
                name: fields.text().label("Name").required("Name is required."),
                singularApiName: fields
                    .text()
                    .label("Singular API Name")
                    .required("Singular API Name is required."),
                singleEntry: fields.boolean().label("Single entry model").defaultValue(false),
                singleEntryPublishing: fields
                    .boolean()
                    .label("Enable publishing")
                    .description("Adds drafts, revisions and publishing. Cannot be changed later.")
                    .defaultValue(false)
                    .hiddenWhen(({ form }) => !form.field("singleEntry").getValue()),
                pluralApiName: fields
                    .text()
                    .label("Plural API Name")
                    .required("Plural API Name is required.")
                    .schema(createApiNameSchema(() => this.modelsCache.getItems()))
                    .hiddenWhen(({ form }) => form.field("singleEntry").getValue()),
                group: fields
                    .text()
                    .label("Content model group")
                    .required("Group is required.")
                    /*
                     * Options turn the text field into a select. The groups arrive after the form
                     * is built, so they have to be read through a callback.
                     */
                    .options(() => this.groupOptions),
                icon: fields.text().label("Icon").renderer("cmsIconPicker"),
                description: fields.text().label("Description").renderer("textarea"),
                defaultFields: fields
                    .boolean()
                    .label("Create model with default fields")
                    .defaultValue(true)
            }),
            layout: layout => [
                layout.row("name"),
                layout.row("singularApiName"),
                layout.row("singleEntry"),
                layout.row("singleEntryPublishing"),
                layout.row("pluralApiName"),
                layout.row("group"),
                layout.row("icon"),
                layout.row("description"),
                layout.row("defaultFields")
            ]
        });
    }
}

export const NewContentModelPresenter = Abstraction.createImplementation({
    implementation: NewContentModelPresenterImpl,
    dependencies: [
        FormModelFactory,
        ListModelGroupsUseCase,
        ListModelsUseCase,
        CreateModelUseCase,
        ModelGroupsCache,
        ModelsCache
    ]
});
