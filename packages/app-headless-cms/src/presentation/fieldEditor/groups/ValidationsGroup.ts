import { CmsFieldEditorGroup } from "../abstractions.js";
import type { ICmsFieldEditorFormBuilder } from "../abstractions.js";
import type { ICmsFieldEditorContext } from "../abstractions.js";
import type { CmsModelField } from "~/types.js";
import type { CmsModelFieldValidatorsGroup } from "~/presentation/fieldTypes/abstractions.js";
import { CmsFieldValidator } from "~/presentation/fieldValidators/abstractions.js";
import type { ICmsFieldValidator } from "~/presentation/fieldValidators/abstractions.js";
import type { ICmsFieldValidatorFormBuilder } from "~/presentation/fieldValidators/abstractions.js";
import type { FormModelFactory } from "@webiny/app-admin";
import type { FormModel } from "@webiny/app-admin";

function resolveValidatorNames(
    config:
        | string[]
        | CmsModelFieldValidatorsGroup
        | ((field: CmsModelField) => string[] | CmsModelFieldValidatorsGroup)
        | undefined,
    field: CmsModelField
): string[] {
    if (!config) {
        return [];
    }
    if (typeof config === "function") {
        return resolveValidatorNames(config(field), field);
    }
    if (Array.isArray(config)) {
        return config;
    }
    return config.validators.map(v => (typeof v === "string" ? v : v.name));
}

interface ValidatorBuildResult {
    fields: Record<string, FormModelFactory.FieldBuilder>;
    layouts: Map<
        string,
        {
            settingsLayoutFns: Array<
                (l: FormModelFactory.LayoutBuilder) => FormModel.LayoutNodeBuilder[]
            >;
            hasSettings: boolean;
        }
    >;
}

class ValidationsGroupImpl implements CmsFieldEditorGroup.Interface {
    name = "validations";
    label = "Validations";

    constructor(private allValidators: ICmsFieldValidator[]) {}

    buildForm(form: ICmsFieldEditorFormBuilder, context: ICmsFieldEditorContext) {
        const fieldValidatorNames = resolveValidatorNames(
            context.fieldType.validators,
            context.field
        );
        const DEFAULT_LIST_VALIDATORS = ["minLength", "maxLength"];
        const listValidatorNames =
            resolveValidatorNames(context.fieldType.listValidators, context.field).length > 0
                ? resolveValidatorNames(context.fieldType.listValidators, context.field)
                : DEFAULT_LIST_VALIDATORS;

        const fieldValidators = this.allValidators.filter(v =>
            fieldValidatorNames.includes(v.name)
        );
        const listValidators = this.allValidators.filter(v => listValidatorNames.includes(v.name));

        let fieldResult: ValidatorBuildResult | null = null;
        let listResult: ValidatorBuildResult | null = null;

        form.fields(fields => {
            const result: Record<string, FormModelFactory.FieldBuilder> = {};

            if (listValidators.length > 0) {
                listResult = this.buildValidatorFields(
                    fields as FormModelFactory.FieldBuilderRegistry,
                    listValidators,
                    context
                );
                result.listValidation = fields
                    .object()
                    .renderer("passthrough")
                    .hiddenWhen(
                        ({ form }: FormModel.CallbackParams) =>
                            !form.field("general.list").getValue()
                    )
                    .fields(() => listResult!.fields);
            }

            if (fieldValidators.length > 0) {
                fieldResult = this.buildValidatorFields(
                    fields as FormModelFactory.FieldBuilderRegistry,
                    fieldValidators,
                    context
                );
                result.validation = fields
                    .object()
                    .renderer("passthrough")
                    .fields(() => fieldResult!.fields);
            }

            return result;
        });

        const listRule = {
            type: "condition",
            target: "general.list",
            operator: "isFalsy",
            value: null,
            action: "hide" as const
        };

        form.layout(layout => {
            const rows: FormModel.LayoutNodeBuilder[] = [];

            if (listValidators.length > 0 && listResult) {
                rows.push(
                    layout
                        .separator()
                        .title("List validators")
                        .description("These validators are applied to the entire list of values.")
                        .rules([listRule])
                );
                rows.push(
                    layout.object("listValidation", inner =>
                        this.buildValidatorLayouts(inner, listValidators, listResult!)
                    )
                );
            }

            if (fieldValidators.length > 0 && fieldResult) {
                if (listValidators.length > 0) {
                    rows.push(
                        layout
                            .separator()
                            .title("Individual value validators")
                            .description("These validators are applied to each value in the list.")
                            .rules([listRule])
                    );
                }
                rows.push(
                    layout.object("validation", inner =>
                        this.buildValidatorLayouts(inner, fieldValidators, fieldResult!)
                    )
                );
            }

            return rows;
        });
    }

    private buildValidatorLayouts(
        layout: FormModelFactory.LayoutBuilder,
        validators: ICmsFieldValidator[],
        result: ValidatorBuildResult
    ): FormModel.LayoutNodeBuilder[] {
        return validators.map(validator => {
            const meta = result.layouts.get(validator.name);
            return layout.object(validator.name, inner => {
                const rows: FormModel.LayoutNodeBuilder[] = [inner.row("message")];
                if (meta && meta.hasSettings) {
                    rows.push(
                        inner.object("settings", settingsLayout =>
                            meta.settingsLayoutFns.flatMap(fn => fn(settingsLayout))
                        )
                    );
                }
                return rows;
            });
        });
    }

    private buildValidatorFields(
        fields: FormModelFactory.FieldBuilderRegistry,
        validators: ICmsFieldValidator[],
        context: ICmsFieldEditorContext
    ): ValidatorBuildResult {
        const resultFields: Record<string, FormModelFactory.FieldBuilder> = {};
        const layouts = new Map<
            string,
            {
                settingsLayoutFns: Array<
                    (l: FormModelFactory.LayoutBuilder) => FormModel.LayoutNodeBuilder[]
                >;
                hasSettings: boolean;
            }
        >();

        for (const validator of validators) {
            let messageDescription = "This message will be displayed to the user.";
            if (validator.variables && validator.variables.length > 0) {
                const vars = validator.variables.map(v => `{${v.name}}`).join(", ");
                messageDescription += ` Available variables: ${vars}.`;
            }

            const notEnabled = ({ field }: FormModel.CallbackParams) =>
                !field.parent().field("enabled").getValue();

            const childFields: Record<string, FormModelFactory.FieldBuilder> = {
                enabled: fields.boolean().label("Enabled").defaultValue(false).hidden(),
                message: fields
                    .text()
                    .label("Message")
                    .description(messageDescription)
                    .defaultValue(validator.defaultMessage)
                    .hiddenWhen(notEnabled)
            };

            const settingsLayoutFns: Array<
                (l: FormModelFactory.LayoutBuilder) => FormModel.LayoutNodeBuilder[]
            > = [];
            let hasSettings = false;

            if (validator.buildSettingsForm) {
                const settingsFieldsFns: Array<
                    (
                        f: FormModelFactory.FieldBuilderRegistry
                    ) => Record<string, FormModelFactory.FieldBuilder>
                > = [];

                const builder: ICmsFieldValidatorFormBuilder = {
                    message: childFields.message,
                    fields: fn => {
                        settingsFieldsFns.push(fn);
                    },
                    layout: fn => {
                        settingsLayoutFns.push(fn);
                    }
                };
                validator.buildSettingsForm(builder, { field: context.field });

                if (settingsFieldsFns.length > 0) {
                    hasSettings = true;
                    childFields.settings = fields
                        .object()
                        .renderer("passthrough")
                        .hiddenWhen(notEnabled)
                        .fields((f: FormModelFactory.FieldBuilderRegistry) => {
                            const merged: Record<string, FormModelFactory.FieldBuilder> = {};
                            for (const fn of settingsFieldsFns) {
                                Object.assign(merged, fn(f));
                            }
                            return merged;
                        });
                }
            }

            layouts.set(validator.name, { settingsLayoutFns, hasSettings });

            resultFields[validator.name] = fields
                .object()
                .label(validator.label)
                .description(validator.description)
                .renderer("cmsValidatorItem")
                .fields(() => childFields);
        }

        return { fields: resultFields, layouts };
    }

    mapToForm(field: CmsModelField) {
        const validationMap: Record<string, Record<string, unknown>> = {};
        for (const v of field.validation || []) {
            const validator = v as {
                name: string;
                message?: string;
                settings?: Record<string, unknown>;
            };
            validationMap[validator.name] = {
                enabled: true,
                message: validator.message,
                settings: this.settingsToForm(validator.name, validator.settings || {}, field)
            };
        }

        const listValidationMap: Record<string, Record<string, unknown>> = {};
        for (const v of field.listValidation || []) {
            listValidationMap[v.name] = {
                enabled: true,
                message: v.message,
                settings: this.settingsToForm(v.name, v.settings || {}, field)
            };
        }

        return {
            validation: validationMap,
            listValidation: listValidationMap
        };
    }

    mapFromForm(formData: Record<string, unknown>, field: CmsModelField) {
        field.validation = this.flattenValidators(
            (formData.validation || {}) as Record<string, any>,
            field
        );
        field.listValidation = this.flattenValidators(
            (formData.listValidation || {}) as Record<string, any>,
            field
        );
    }

    private flattenValidators(
        data: Record<
            string,
            {
                enabled?: boolean;
                message?: string;
                settings?: Record<string, unknown>;
            }
        >,
        field: CmsModelField
    ) {
        return Object.entries(data)
            .filter(([, v]) => v && v.enabled)
            .map(([name, v]) => ({
                name,
                message: v.message,
                settings: this.settingsFromForm(name, v.settings, field)
            }));
    }

    private settingsToForm(
        name: string,
        settings: Record<string, unknown>,
        field: CmsModelField
    ): Record<string, unknown> {
        const validator = this.allValidators.find(v => v.name === name);
        if (!validator?.mapSettingsToForm) {
            return settings;
        }
        return validator.mapSettingsToForm(settings, { field });
    }

    private settingsFromForm(
        name: string,
        settings: Record<string, unknown> | undefined,
        field: CmsModelField
    ): Record<string, unknown> | undefined {
        const validator = this.allValidators.find(v => v.name === name);
        if (!settings || !validator?.mapSettingsFromForm) {
            return settings;
        }
        return validator.mapSettingsFromForm(settings, { field });
    }
}

export const ValidationsGroup = CmsFieldEditorGroup.createImplementation({
    implementation: ValidationsGroupImpl,
    dependencies: [[CmsFieldValidator, { multiple: true }]]
});
