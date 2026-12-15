import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModelField } from "@webiny/api-headless-cms/types/index.js";
import type { FieldDescriptorDto } from "~/api/domain/FieldDescriptor.js";
import type { FieldKind } from "~/api/domain/FieldDescriptor.js";
import type { TemplateDescriptorDto } from "~/api/domain/FieldDescriptor.js";
import { ModelFields } from "~/api/domain/ModelFields.js";

/**
 * Reads a content model as the fields the differ walks.
 *
 * Reads `model.fields` and the nested `settings.fields` / `settings.templates` directly rather than
 * going through `ModelToAstConverter`. The AST is built from the GraphQL field-type registry, which
 * the CMS registers only while building its schema, and capture runs inside an entry write that
 * can happen with no schema built. Diffing needs three facts per field (does it nest, does it
 * repeat, what are its children), and all three are on the field itself. A test pins this reading
 * to the AST's, so the two cannot drift apart unnoticed.
 *
 * Values are keyed by `fieldId`, which is what capture sees: `storageId` keys exist only below the
 * storage transforms.
 */
export class ModelToModelFieldsMapper {
    /** Fields that only shape the form. They hold no value, so they can never differ. */
    private static readonly LAYOUT_ONLY_TYPES = new Set(["uiSeparator", "uiAlert", "uiTabs"]);

    static toModelFields(model: Pick<CmsModel, "fields">): ModelFields {
        const descriptors = ModelToModelFieldsMapper.toDescriptors(model.fields ?? []);
        return ModelFields.from(descriptors);
    }

    static toDescriptors(fields: CmsModelField[]): FieldDescriptorDto[] {
        const descriptors: FieldDescriptorDto[] = [];

        for (const field of fields) {
            if (ModelToModelFieldsMapper.LAYOUT_ONLY_TYPES.has(field.type)) {
                continue;
            }

            descriptors.push(ModelToModelFieldsMapper.toDescriptor(field));
        }

        return descriptors;
    }

    private static toDescriptor(field: CmsModelField): FieldDescriptorDto {
        const kind = ModelToModelFieldsMapper.kindOf(field);

        const descriptor: FieldDescriptorDto = {
            fieldId: field.fieldId,
            // The label is captured into each record, so an old record stays legible after the
            // field is renamed. The id is a better fallback than an empty timeline row.
            label: field.label || field.fieldId,
            kind,
            list: field.list === true
        };

        if (kind === "object") {
            descriptor.fields = ModelToModelFieldsMapper.toDescriptors(
                field.settings?.fields ?? []
            );
        }
        if (kind === "dynamicZone") {
            descriptor.templates = ModelToModelFieldsMapper.toTemplates(field);
        }

        return descriptor;
    }

    private static kindOf(field: CmsModelField): FieldKind {
        if (field.type === "object") {
            return "object";
        }
        if (field.type === "dynamicZone") {
            return "dynamicZone";
        }
        return "scalar";
    }

    private static toTemplates(field: CmsModelField): TemplateDescriptorDto[] | undefined {
        const templates = field.settings?.templates;
        if (!Array.isArray(templates)) {
            return undefined;
        }

        return templates.map(template => {
            const fields = ModelToModelFieldsMapper.toDescriptors(template.fields ?? []);
            return { id: template.id, label: template.name ?? template.id, fields };
        });
    }
}
