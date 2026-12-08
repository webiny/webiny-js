import type { IFieldBuilder } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFieldBuilderRegistry } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFormModelConfig } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { CmsModel } from "~/types.js";
import type { CmsModelField } from "~/types.js";
import type { ICmsFieldTypeMapper } from "./abstractions.js";
import type { ICmsFieldMapperContext } from "./abstractions.js";
import type { ICmsFormModelBuilder } from "./abstractions.js";
import { CmsFormModelBuilder as BuilderAbstraction } from "./abstractions.js";
import { CmsFieldTypeMapper } from "./abstractions.js";
import { CmsFieldRenderer } from "~/presentation/fieldRenderers/abstractions.js";
import type { ICmsFieldRenderer } from "~/presentation/fieldRenderers/abstractions.js";
import { collectFieldIds } from "./CmsLayoutMapper.js";
import { mapCmsLayout } from "./CmsLayoutMapper.js";
import { createBuiltInMappers } from "./mappers/index.js";
import { applyFieldProps } from "./mappers/applyFieldProps.js";

class CmsFormModelBuilderImpl implements ICmsFormModelBuilder {
    private mappers: Map<string, ICmsFieldTypeMapper>;
    private rendererMap: Map<string, string>;
    private renderers: Map<string, ICmsFieldRenderer>;

    constructor(
        customMappers: ICmsFieldTypeMapper[] | undefined,
        fieldRenderers: ICmsFieldRenderer[] | undefined
    ) {
        this.mappers = new Map();
        for (const mapper of createBuiltInMappers()) {
            this.mappers.set(mapper.type, mapper);
        }
        for (const mapper of customMappers || []) {
            this.mappers.set(mapper.type, mapper);
        }

        this.rendererMap = new Map();
        this.renderers = new Map();
        for (const renderer of fieldRenderers || []) {
            this.rendererMap.set(renderer.rendererName, renderer.formRenderer);
            this.renderers.set(renderer.rendererName, renderer);
        }
    }

    build(model: CmsModel): IFormModelConfig {
        const context: ICmsFieldMapperContext = {
            model,
            rendererMap: this.rendererMap,
            mapField: (field, registry) => this.mapField(field, registry, context)
        };

        const idToFieldId = new Map<string, string>();
        for (const field of model.fields) {
            idToFieldId.set(field.id, field.fieldId);
        }

        const fieldIdsInLayout = model.layout ? collectFieldIds(model.layout, idToFieldId) : null;

        return {
            fields: registry => {
                const result: Record<string, IFieldBuilder> = {};
                for (const field of model.fields) {
                    const builder = this.mapField(field, registry, context);
                    if (fieldIdsInLayout && !fieldIdsInLayout.has(field.fieldId)) {
                        builder.hidden();
                    }
                    result[field.fieldId] = builder;
                }
                return result;
            },
            layout: model.layout
                ? layout => mapCmsLayout(model.layout!, layout, idToFieldId)
                : undefined
        };
    }

    private mapField(
        modelField: CmsModelField,
        registry: IFieldBuilderRegistry,
        context: ICmsFieldMapperContext
    ): IFieldBuilder {
        const field = this.withCompatibleRenderer(modelField, context.model);
        const mapper = this.mappers.get(field.type);
        if (mapper) {
            return mapper.map(field, registry, context);
        }

        return applyFieldProps(registry.text(), field, context.rendererMap);
    }

    /**
     * A list renderer can't render a single value: `dateTimeInputs` calls `.map()` on a
     * stored date string and crashes the form. When a single-value field is configured with
     * a renderer that only accepts list fields, drop it so the field type's default
     * single-value renderer is used instead.
     */
    private withCompatibleRenderer(field: CmsModelField, model: CmsModel): CmsModelField {
        if (field.list || !field.renderer || typeof field.renderer !== "object") {
            return field;
        }
        const renderer = this.renderers.get(field.renderer.name);
        if (!renderer || renderer.canUse({ field, model })) {
            return field;
        }
        if (!renderer.canUse({ field: { ...field, list: true }, model })) {
            return field;
        }
        if (process.env.NODE_ENV === "development") {
            console.warn(
                `[CmsFormModelBuilder] Renderer "${field.renderer.name}" is for list fields; ` +
                    `field "${field.fieldId}" is not a list and uses its default renderer instead.`
            );
        }
        // Mappers treat a missing renderer as "use the field type's default".
        const { renderer: _renderer, ...rest } = field;
        return rest as CmsModelField;
    }
}

export const CmsFormModelBuilder = BuilderAbstraction.createImplementation({
    implementation: CmsFormModelBuilderImpl,
    dependencies: [
        [CmsFieldTypeMapper, { multiple: true, optional: true }],
        [CmsFieldRenderer, { multiple: true, optional: true }]
    ]
});
