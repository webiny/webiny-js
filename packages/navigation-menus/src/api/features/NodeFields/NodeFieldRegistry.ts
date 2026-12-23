import { z } from "zod";
import { NavigationMenuNodeExtension } from "./abstractions/index.js";
import { NodeFieldRegistry as RegistryAbstraction } from "./abstractions/index.js";
import { UrlTemplateDate } from "~/api/contracts/urlTemplate/UrlTemplateDate.js";
import { NodeFieldBuilder } from "./NodeFieldBuilder.js";
import type { NodeFieldDefinition } from "./types.js";
import type { NodeFieldIssue } from "./types.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME_PATTERN =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/;

class NodeFieldRegistryImpl implements RegistryAbstraction.Interface {
    private readonly definitions: NodeFieldDefinition[];
    private readonly rows: string[][];
    private readonly schemas = new Map<string, z.ZodType>();

    public constructor(extensions: NavigationMenuNodeExtension.Interface[]) {
        const builder = new NodeFieldBuilder();
        for (const extension of extensions) {
            extension.execute(builder);
        }
        this.definitions = builder.getDefinitions();
        this.rows = builder.getLayout();
        for (const definition of this.definitions) {
            this.schemas.set(definition.fieldId, NodeFieldRegistryImpl.createSchema(definition));
        }
    }

    public list(): NodeFieldDefinition[] {
        return this.definitions;
    }

    public translatableIds(): string[] {
        const translatable = this.definitions.filter(definition => definition.translatable);
        return translatable.map(definition => definition.fieldId);
    }

    public layout(): string[][] {
        return this.rows;
    }

    public validate(extensions: Record<string, unknown>): NodeFieldIssue[] {
        const issues: NodeFieldIssue[] = [];
        for (const definition of this.definitions) {
            const { fieldId } = definition;
            const value = extensions[fieldId];
            const isText = definition.type === "text" || definition.type === "longText";
            const missing = value === null || value === undefined || (isText && value === "");
            if (missing) {
                if (definition.required) {
                    issues.push({ fieldId, message: "Value is required." });
                }
                continue;
            }
            const result = this.schemas.get(fieldId)!.safeParse(value);
            if (!result.success) {
                issues.push({ fieldId, message: result.error.issues[0].message });
            }
        }
        return issues;
    }

    private static createSchema(definition: NodeFieldDefinition): z.ZodType {
        switch (definition.type) {
            case "text":
            case "longText": {
                let schema = z.string();
                if (definition.minLength !== undefined) {
                    schema = schema.min(definition.minLength);
                }
                if (definition.maxLength !== undefined) {
                    schema = schema.max(definition.maxLength);
                }
                if (definition.pattern !== undefined) {
                    const pattern = new RegExp(definition.pattern, definition.patternFlags);
                    schema = schema.regex(pattern);
                }
                return schema;
            }
            case "number": {
                let schema = z.number().finite();
                if (definition.min !== undefined) {
                    schema = schema.min(definition.min);
                }
                if (definition.max !== undefined) {
                    schema = schema.max(definition.max);
                }
                return schema;
            }
            case "boolean":
                return z.boolean();
            case "select": {
                const values = (definition.options ?? []).map(option => option.value);
                return z.string().refine(value => values.includes(value), {
                    message: "Must be one of the available options."
                });
            }
            case "date":
                return z
                    .string()
                    .refine(
                        value =>
                            (DATE_PATTERN.test(value) || DATE_TIME_PATTERN.test(value)) &&
                            UrlTemplateDate.from(value) !== undefined,
                        { message: "Must be an ISO date (YYYY-MM-DD) or datetime." }
                    );
        }
    }
}

export const NodeFieldRegistry = RegistryAbstraction.createImplementation({
    implementation: NodeFieldRegistryImpl,
    dependencies: [[NavigationMenuNodeExtension, { multiple: true }]]
});
