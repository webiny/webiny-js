import type { FieldRendererName } from "@webiny/app-admin/features/formModel/index.js";
import type { IFieldBuilder } from "@webiny/app-admin/features/formModel/index.js";
import type { IFieldBuilderRegistry } from "@webiny/app-admin/features/formModel/index.js";
import type { IFormModelConfig } from "@webiny/app-admin/features/formModel/index.js";
import type { NodeFieldDefinition } from "~/admin/domain/NodeFieldDefinition.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";

export type NodeFieldChangeHandler = (fieldId: string, value: unknown) => void;

type NodeFieldType = NodeFieldDefinition["type"];

export class NodeFieldsForm {
    private static readonly DEFAULT_RENDERERS: Record<NodeFieldType, FieldRendererName> = {
        text: "textInput",
        longText: "textarea",
        number: "numberInput",
        boolean: "switch",
        select: "select",
        date: "dateTimeInput"
    };

    private static readonly NOT_TRANSLATED_TEXT =
        "Not translated: the next sync replaces it with the original's value.";

    /*
     * `required` has no client rule: the server validates and its issues come back through
     * `setErrors`, while FormModel's `required()` always validates.
     */
    public static config(
        fields: NodeFieldsData,
        values: Record<string, unknown>,
        readOnly: boolean,
        onChange: NodeFieldChangeHandler,
        lockNonTranslatable = false
    ): IFormModelConfig {
        const config: IFormModelConfig = {
            fields: registry => {
                const builders: Record<string, IFieldBuilder> = {};
                for (const definition of fields.fields) {
                    const { fieldId } = definition;
                    const locked = lockNonTranslatable && !definition.translatable;
                    const builder = NodeFieldsForm.builder(registry, definition)
                        .label(definition.label)
                        .renderer(
                            (definition.renderer as FieldRendererName | undefined) ??
                                NodeFieldsForm.DEFAULT_RENDERERS[definition.type]
                        )
                        .disabled(readOnly || locked)
                        .afterChange(value => onChange(fieldId, value));
                    if (locked) {
                        builder.note(NodeFieldsForm.NOT_TRANSLATED_TEXT);
                    } else if (definition.description) {
                        builder.note(definition.description);
                    }
                    if (Object.hasOwn(values, fieldId)) {
                        builder.defaultValue(values[fieldId]);
                    }
                    builders[fieldId] = builder;
                }
                return builders;
            }
        };
        if (fields.layout.length > 0) {
            config.layout = layout => fields.layout.map(row => layout.row(...row));
        }
        return config;
    }

    private static builder(
        registry: IFieldBuilderRegistry,
        definition: NodeFieldDefinition
    ): IFieldBuilder {
        switch (definition.type) {
            case "text":
            case "longText":
                return registry.text();
            case "number":
                return registry.number();
            case "boolean":
                return registry.boolean();
            case "select":
                return registry.text().options(definition.options ?? []);
            case "date":
                // `datetime` is date only by default: the value is `YYYY-MM-DD`.
                return registry.datetime();
        }
    }
}
