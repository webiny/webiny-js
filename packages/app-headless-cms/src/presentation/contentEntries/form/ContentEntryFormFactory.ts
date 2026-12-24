import { FormModelFactory } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { FormModel } from "@webiny/app-admin";
import type { CmsModel } from "~/types.js";
import { CmsFormModelBuilder } from "~/features/formModel/abstractions.js";
import { ContentEntryFormFactory as Abstraction } from "./abstractions.js";
import { ContentEntryFormModelModifier } from "./abstractions.js";

class ContentEntryFormFactoryImpl implements Abstraction.Interface {
    constructor(
        private readonly formModelFactory: FormModelFactory.Interface,
        private readonly cmsFormModelBuilder: CmsFormModelBuilder.Interface,
        private readonly formModelModifiers: ContentEntryFormModelModifier.Interface[]
    ) {}

    create(model: CmsModel, values?: Record<string, unknown>): FormModel.Interface {
        const formConfig = this.cmsFormModelBuilder.build(model);
        const form = this.formModelFactory.create(formConfig);
        for (const modifier of this.formModelModifiers) {
            modifier.modifyForm(form, model);
        }
        if (values) {
            form.setData(values);
            form.reset();
        }
        return form;
    }
}

export const ContentEntryFormFactory = Abstraction.createImplementation({
    implementation: ContentEntryFormFactoryImpl,
    dependencies: [
        FormModelFactory,
        CmsFormModelBuilder,
        [ContentEntryFormModelModifier, { multiple: true }]
    ]
});
