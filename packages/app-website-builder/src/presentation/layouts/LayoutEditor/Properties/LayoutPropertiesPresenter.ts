import { computed } from "mobx";
import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import type { IFieldBuilderRegistry } from "@webiny/app-admin";
import type { IFormModel } from "@webiny/app-admin";
import type { IFormModelFactory } from "@webiny/app-admin";
import { FormModelFactory } from "@webiny/app-admin";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { GetLayoutUsageUseCase } from "~/features/layouts/index.js";
import { UpdateLayoutUseCase } from "~/features/layouts/index.js";
import { getLayoutErrorMessage } from "~/features/layouts/index.js";
import { getLayoutModelsLabel } from "~/features/layouts/index.js";
import { LayoutSlug } from "~/shared/LayoutSlug.js";
import { LayoutPropertiesPresenter as PresenterAbstraction } from "./abstractions.js";

class LayoutPropertiesPresenterImpl implements PresenterAbstraction.Interface {
    private form: IFormModel | null = null;
    private params: PresenterAbstraction.Init | null = null;
    private saving = false;
    private renameWarning: string | null = null;
    // The slug the rename warning was shown for: saving it again confirms the rename.
    private warnedSlug: string | null = null;

    constructor(
        private factory: IFormModelFactory,
        private updateLayout: UpdateLayoutUseCase.Interface,
        private getLayoutUsage: GetLayoutUsageUseCase.Interface,
        private notifications: Notifications.Interface
    ) {
        makeAutoObservable<
            LayoutPropertiesPresenterImpl,
            "factory" | "updateLayout" | "getLayoutUsage" | "notifications" | "params"
        >(
            this,
            {
                vm: computed,
                factory: false,
                updateLayout: false,
                getLayoutUsage: false,
                notifications: false,
                params: false
            },
            { autoBind: true }
        );
    }

    get vm(): PresenterAbstraction.ViewModel {
        return {
            form: this.form ? this.form.vm : null,
            saving: this.saving,
            renameWarning: this.renameWarning
        };
    }

    init(params: PresenterAbstraction.Init) {
        this.params = params;
        this.saving = false;
        this.renameWarning = null;
        this.warnedSlug = null;
        this.form = this.buildForm(params);
    }

    async submit() {
        const params = this.params;
        if (!this.form || !params) {
            return null;
        }
        const data = await this.form.submit();
        if (!data) {
            return null;
        }

        const properties: Record<string, string> = { title: String(data.title ?? "").trim() };
        if (!params.isLanguageVersion) {
            properties.slug = LayoutSlug.fromInput(data.slug).complete().toString();
        }

        runInAction(() => {
            this.saving = true;
        });

        const warned = await this.warnBeforeRename(params, properties.slug);
        if (warned) {
            runInAction(() => {
                this.saving = false;
            });
            return null;
        }

        const result = await this.updateLayout.execute(params.id, { properties });
        runInAction(() => {
            this.saving = false;
        });

        if (result.isFail()) {
            this.notifications.warning({
                title: "Could not save the layout settings",
                description: getLayoutErrorMessage(result.error)
            });
            return null;
        }
        return result.value;
    }

    /**
     * A CMS model names a layout by its slug in code, so renaming it leaves the model's entries without the
     * layout until that code changes. The first save of a new slug names those models instead of saving.
     */
    private async warnBeforeRename(params: PresenterAbstraction.Init, slug: string | undefined) {
        if (!params.slug || !slug || slug === params.slug || slug === this.warnedSlug) {
            return false;
        }

        // Without the usage, the rename goes ahead as if nothing named the slug.
        const result = await this.getLayoutUsage.execute(params.id);
        if (result.isFail() || result.value.models.length === 0) {
            return false;
        }
        const usage = result.value;

        const label = getLayoutModelsLabel(usage.models);
        const its = usage.models.length === 1 ? "its" : "their";
        runInAction(() => {
            this.warnedSlug = slug;
            this.renameWarning = `This layout is used by ${label}, whose "layout" setting in code names the slug "${params.slug}". Until it names "${slug}", ${its} entries render without this layout. Click Save again to rename it.`;
        });
        return true;
    }

    private buildForm(params: PresenterAbstraction.Init): IFormModel {
        const title = (fields: IFieldBuilderRegistry) =>
            fields.text().label("Title").required("Title is required").defaultValue(params.title);

        // A language version is named by its source's slug: it has none to edit.
        if (params.isLanguageVersion) {
            return this.factory.create({
                fields: fields => ({ title: title(fields) }),
                layout: layout => [layout.row("title")]
            });
        }

        return this.factory.create({
            fields: fields => ({
                title: title(fields),
                // An older layout without a slug is offered one made from its title.
                slug: fields
                    .text()
                    .label("Slug")
                    .description(
                        "Code uses it to render content in this layout. It must be unique."
                    )
                    .required("Slug is required")
                    .defaultValue(params.slug || LayoutSlug.fromTitle(params.title).toString())
                    .beforeChange(value => LayoutSlug.fromInput(value).toString())
            }),
            layout: layout => [layout.row("title"), layout.row("slug")]
        });
    }
}

export const LayoutPropertiesPresenterRegistration = PresenterAbstraction.createImplementation({
    implementation: LayoutPropertiesPresenterImpl,
    dependencies: [FormModelFactory, UpdateLayoutUseCase, GetLayoutUsageUseCase, Notifications]
});
