import type { ICmsFieldTypeMapper } from "../abstractions.js";
import type { ICmsFieldMapperContext } from "../abstractions.js";
import type { IFieldBuilder } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFieldBuilderRegistry } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IObjectFieldBuilder } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { CmsModelField } from "~/types.js";
import { applyFieldProps } from "./applyFieldProps.js";
import { mapCmsNestedLayout } from "../CmsLayoutMapper.js";
import { generateAlphaNumericLowerCaseId } from "@webiny/utils/generateId";

export class ObjectFieldMapper implements ICmsFieldTypeMapper {
    readonly type = "object";

    map(
        field: CmsModelField,
        registry: IFieldBuilderRegistry,
        context: ICmsFieldMapperContext
    ): IFieldBuilder {
        const builder = registry.object() as IObjectFieldBuilder;

        const childFields = field.settings?.fields;
        if (childFields && childFields.length > 0) {
            builder.fields(childRegistry => {
                const result: Record<string, IFieldBuilder> = {};
                result["_id"] = childRegistry
                    .text()
                    .hidden()
                    .defaultValue(() => generateAlphaNumericLowerCaseId(12))
                    .cloneValue(() => generateAlphaNumericLowerCaseId(12));
                for (const child of childFields) {
                    result[child.fieldId] = context.mapField(child, childRegistry);
                }
                return result;
            });

            const layout = mapCmsNestedLayout(field.settings?.layout, childFields);
            if (layout) {
                builder.layout(layout);
            }
        }

        return applyFieldProps(builder, field, context.rendererMap);
    }
}
