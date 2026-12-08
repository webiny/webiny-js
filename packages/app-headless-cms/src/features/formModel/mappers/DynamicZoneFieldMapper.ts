import type { ICmsFieldTypeMapper } from "../abstractions.js";
import type { ICmsFieldMapperContext } from "../abstractions.js";
import type { IFieldBuilder } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFieldBuilderRegistry } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IObjectFieldBuilder } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { CmsModelField } from "~/types.js";
import type { CmsDynamicZoneTemplate } from "~/types.js";
import { applyFieldProps } from "./applyFieldProps.js";
import { mapCmsNestedLayout } from "../CmsLayoutMapper.js";
import type { ITemplateIcon } from "@webiny/app-admin/features/formModel/index.js";
import { generateAlphaNumericLowerCaseId } from "@webiny/utils/generateId";

export class DynamicZoneFieldMapper implements ICmsFieldTypeMapper {
    readonly type = "dynamicZone";

    map(
        field: CmsModelField,
        registry: IFieldBuilderRegistry,
        context: ICmsFieldMapperContext
    ): IFieldBuilder {
        const builder = registry.object() as IObjectFieldBuilder;

        const templates = field.settings?.templates as CmsDynamicZoneTemplate[] | undefined;
        if (templates) {
            for (const template of templates) {
                builder.template(template.id, t => {
                    t.label(template.name);
                    if (template.description) {
                        t.description(template.description);
                    }
                    if (template.icon) {
                        const icon = template.icon;
                        if (typeof icon === "object" && "name" in icon) {
                            t.icon(icon as ITemplateIcon);
                        } else if (typeof icon === "string") {
                            t.icon({ type: "icon", name: icon });
                        }
                    }
                    t.fields(childRegistry => {
                        const result: Record<string, IFieldBuilder> = {};
                        result["_id"] = childRegistry
                            .text()
                            .hidden()
                            .defaultValue(() => generateAlphaNumericLowerCaseId(12))
                            .cloneValue(() => generateAlphaNumericLowerCaseId(12));
                        if (template.fields && template.fields.length > 0) {
                            for (const child of template.fields) {
                                result[child.fieldId] = context.mapField(child, childRegistry);
                            }
                        }
                        return result;
                    });
                    const layout = mapCmsNestedLayout(template.layout, template.fields ?? []);
                    if (layout) {
                        t.layout(layout);
                    }
                });
            }
        }

        return applyFieldProps(builder, field, context.rendererMap);
    }
}
