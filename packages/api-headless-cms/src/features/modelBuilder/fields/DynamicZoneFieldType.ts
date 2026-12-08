import { FieldType } from "./abstractions.js";
import { type IFieldTypeFactory } from "./abstractions.js";
import { type FieldBuildResult } from "./BaseFieldBuilder.js";
import { DataFieldBuilder } from "./FieldBuilder.js";
import { type BaseFieldBuilder } from "./FieldBuilder.js";
import { type IFieldBuilderRegistry } from "../abstractions.js";
import type { CmsIcon } from "~/types/index.js";
import type { CmsModelField } from "~/types/index.js";
import type { CmsModelFieldValidation } from "~/types/index.js";
import type { CmsModelLayoutCell } from "~/types/index.js";

interface IDynamicZoneTemplate {
    id: string;
    name: string;
    gqlTypeName: string;
    icon: CmsIcon | undefined;
    description: string;
    componentName?: string;
    fields: any[];
    layout: CmsModelLayoutCell[][];
    validation: CmsModelFieldValidation[];
}

export interface IDynamicZoneFieldBuilder extends DataFieldBuilder<"dynamicZone"> {
    required(message?: string): this;

    template(
        id: string,
        config: {
            name: string;
            gqlTypeName: string;
            icon?: CmsIcon;
            description?: string;
            componentName?: string;
            fields: (registry: IFieldBuilderRegistry) => Record<string, BaseFieldBuilder<any>>;
            layout?: string[][];
        }
    ): this;
}

interface IDynamicZoneFieldBuilderTemplateConfig {
    name: string;
    gqlTypeName: string;
    icon?: CmsIcon;
    description?: string;
    componentName?: string;
    fields: (registry: IFieldBuilderRegistry) => Record<string, BaseFieldBuilder<any>>;
    layout?: string[][];
}

class DynamicZoneFieldBuilder
    extends DataFieldBuilder<"dynamicZone">
    implements IDynamicZoneFieldBuilder
{
    private readonly templates: IDynamicZoneTemplate[] = [];

    public constructor(private registry: IFieldBuilderRegistry) {
        super("dynamicZone");
    }

    public required(message?: string): this {
        return this.validation({
            name: "required",
            message: message || "Field is required",
            settings: {}
        });
    }

    public template(id: string, config: IDynamicZoneFieldBuilderTemplateConfig): this {
        const fieldBuilders = config.fields(this.registry);
        const fields: CmsModelField[] = [];
        const layoutReplacements = new Map<string, CmsModelLayoutCell>();

        for (const [key, fieldBuilder] of Object.entries(fieldBuilders)) {
            fieldBuilder.fieldId(key);
            const result: FieldBuildResult = (fieldBuilder as any).build();
            if (result.type === "layout") {
                layoutReplacements.set(key, result.layoutCell);
                if (result.fields) {
                    fields.push(...result.fields);
                }
            } else {
                fields.push(result.field);
            }
        }

        const rawLayout: string[][] = config.layout || [];
        const layout = rawLayout.map(row => row.map(cell => layoutReplacements.get(cell) ?? cell));

        this.templates.push({
            id,
            name: config.name,
            gqlTypeName: config.gqlTypeName,
            icon: config.icon,
            description: config.description || "",
            componentName: config.componentName,
            fields,
            layout,
            validation: []
        });

        return this;
    }

    public override build() {
        // Set templates in settings before building
        this.config.settings = this.config.settings || {};
        this.config.settings.templates = this.templates;
        this.config.listValidation = [];
        return super.build();
    }
}

class DynamicZoneFieldTypeFactory implements IFieldTypeFactory {
    public readonly type = "dynamicZone";

    public create(registry: IFieldBuilderRegistry): IDynamicZoneFieldBuilder {
        return new DynamicZoneFieldBuilder(registry);
    }
}

export const DynamicZoneFieldType = FieldType.createImplementation({
    implementation: DynamicZoneFieldTypeFactory,
    dependencies: []
});

// Module augmentation for TypeScript autocomplete
declare module "../abstractions.js" {
    interface IFieldBuilderRegistry {
        dynamicZone(): IDynamicZoneFieldBuilder;
    }
}
