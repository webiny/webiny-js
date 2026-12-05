import type {
    FieldRendererName,
    IFieldBuilder,
    IFieldBuilderRegistry,
    IFormModelConfig
} from "@webiny/app-admin/features/formModel/index.js";
import type { NodeFieldDefinition, NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";

/** Called with the field id and the form value after each change of a custom field. */
export type NodeFieldChangeHandler = (fieldId: string, value: unknown) => void;

type NodeFieldType = NodeFieldDefinition["type"];

const DEFAULT_RENDERERS: Record<NodeFieldType, FieldRendererName> = {
    text: "textInput",
    longText: "textarea",
    number: "numberInput",
    boolean: "switch",
    select: "select",
    date: "dateTimeInput"
};

const createBuilder = (
    registry: IFieldBuilderRegistry,
    definition: NodeFieldDefinition
): IFieldBuilder => {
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
            // Date only by default: the value is `YYYY-MM-DD`.
            return registry.datetime();
    }
};

/**
 * The custom fields form of a node (Decision 9): label, description (as the note), renderer and
 * options only. `required` has no client rule (the server validates and its issues come back
 * through `setErrors`); FormModel's `required()` always validates, so the label stays as it is.
 */
export const buildNodeFieldsForm = (
    fields: NodeFieldsData,
    values: Record<string, unknown>,
    readOnly: boolean,
    onChange: NodeFieldChangeHandler
): IFormModelConfig => ({
    fields: registry => {
        const builders: Record<string, IFieldBuilder> = {};
        for (const definition of fields.fields) {
            const { fieldId } = definition;
            const builder = createBuilder(registry, definition)
                .label(definition.label)
                .renderer(
                    (definition.renderer as FieldRendererName | undefined) ??
                        DEFAULT_RENDERERS[definition.type]
                )
                .disabled(readOnly)
                .afterChange(value => onChange(fieldId, value));
            if (definition.description) {
                builder.note(definition.description);
            }
            if (Object.hasOwn(values, fieldId)) {
                builder.defaultValue(values[fieldId]);
            }
            builders[fieldId] = builder;
        }
        return builders;
    },
    layout:
        fields.layout.length > 0
            ? layout => fields.layout.map(row => layout.row(...row))
            : undefined
});
