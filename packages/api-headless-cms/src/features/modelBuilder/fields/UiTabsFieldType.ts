import { FieldType } from "./abstractions.js";
import { type IFieldTypeFactory } from "./abstractions.js";
import { BaseFieldBuilder } from "./BaseFieldBuilder.js";
import { type FieldBuildResult } from "./BaseFieldBuilder.js";
import { type LayoutFieldBuildResult } from "./BaseFieldBuilder.js";
import { LayoutFieldBuilder } from "./LayoutFieldBuilder.js";
import { type IFieldBuilderRegistry } from "../abstractions.js";
import type { CmsIcon } from "~/types/index.js";
import type { CmsModelField } from "~/types/index.js";
import type { CmsModelLayout } from "~/types/index.js";
import type { CmsModelLayoutCell } from "~/types/index.js";
import type { FieldRule } from "~/types/index.js";

interface ITab {
    id: string;
    label: string;
    icon: CmsIcon | undefined;
    description: string;
    fields: CmsModelField[];
    layout: CmsModelLayout;
    rules?: FieldRule[];
}

interface ITabConfig {
    label: string;
    icon?: CmsIcon;
    description?: string;
    fields: (registry: IFieldBuilderRegistry) => Record<string, BaseFieldBuilder<any>>;
    layout?: string[][];
    rules?: FieldRule[];
}

export interface IUiTabsFieldBuilder extends LayoutFieldBuilder<"uiTabs"> {
    tab(id: string, config: ITabConfig): this;
}

class TabsFieldBuilder extends LayoutFieldBuilder<"uiTabs"> implements IUiTabsFieldBuilder {
    private readonly tabs: ITab[] = [];

    public constructor(private registry: IFieldBuilderRegistry) {
        super("uiTabs");
    }

    public tab(id: string, config: ITabConfig): this {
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
        const layout: CmsModelLayout = rawLayout.map(row =>
            row.map(cell => layoutReplacements.get(cell) ?? cell)
        );

        this.tabs.push({
            id,
            label: config.label,
            icon: config.icon,
            description: config.description || "",
            fields,
            layout,
            rules: config.rules
        });

        return this;
    }

    public override build(): LayoutFieldBuildResult {
        const hoistedFields: CmsModelField[] = [];
        const layoutTabs = [];

        for (const tab of this.tabs) {
            hoistedFields.push(...tab.fields);
            layoutTabs.push({
                id: tab.id,
                label: tab.label,
                icon: tab.icon || null,
                layout: tab.layout,
                rules: tab.rules
            });
        }

        return {
            type: "layout",
            layoutCell: {
                type: "tabs",
                label: this.config.label,
                description: this.config.description || null,
                help: this.config.help || null,
                tabs: layoutTabs,
                rules: this.config.rules
            },
            fields: hoistedFields
        };
    }
}

class TabsFieldTypeFactory implements IFieldTypeFactory {
    public readonly type = "uiTabs";

    public create(registry: IFieldBuilderRegistry): IUiTabsFieldBuilder {
        return new TabsFieldBuilder(registry);
    }
}

export const UiTabsFieldType = FieldType.createImplementation({
    implementation: TabsFieldTypeFactory,
    dependencies: []
});

// Module augmentation for TypeScript autocomplete
declare module "../abstractions.js" {
    interface IFieldBuilderRegistry {
        uiTabs(): IUiTabsFieldBuilder;
    }
}
