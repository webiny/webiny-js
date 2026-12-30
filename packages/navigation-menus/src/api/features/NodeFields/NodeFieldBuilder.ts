import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import type { INodeFieldChain } from "./types.js";
import type { INodeFieldsBuilder } from "./types.js";
import type { INodeFieldStart } from "./types.js";
import type { NodeFieldDefinition } from "./types.js";
import type { NodeFieldType } from "./types.js";
import type { ValidatorName } from "./NodeFieldValidation.js";
import { NodeFieldChain } from "./NodeFieldChain.js";

const FIELD_ID_PATTERN = /^[a-z][A-Za-z0-9]{0,39}$/;

const VALIDATOR_TYPES: Record<ValidatorName, NodeFieldType[]> = {
    minLength: ["text", "longText"],
    maxLength: ["text", "longText"],
    pattern: ["text", "longText"],
    min: ["number"],
    max: ["number"]
};

export class NodeFieldBuilder implements INodeFieldsBuilder {
    private readonly definitions = new Map<string, NodeFieldDefinition>();
    private layoutRows?: string[][];

    public add(fieldId: string, define: (field: INodeFieldStart) => INodeFieldChain): void {
        if (!FIELD_ID_PATTERN.test(fieldId)) {
            throw new NavigationMenuValidationError(
                `Invalid node fieldId "${fieldId}". It must match ${FIELD_ID_PATTERN.source}.`
            );
        }
        if (this.definitions.has(fieldId)) {
            throw new NavigationMenuValidationError(`Duplicate node fieldId "${fieldId}".`);
        }

        const chain = new NodeFieldChain();
        define(chain);

        const type = chain.typeValue;
        if (!type) {
            throw new NavigationMenuValidationError(
                `Node field "${fieldId}" must define its type.`
            );
        }

        const validation = chain.validationValue;
        for (const name of validation.used) {
            if (!VALIDATOR_TYPES[name].includes(type)) {
                throw new NavigationMenuValidationError(
                    `Validator "${name}" is not supported by node field "${fieldId}" of type "${type}".`
                );
            }
        }

        if (type === "select" && (!chain.optionsValue || chain.optionsValue.length === 0)) {
            throw new NavigationMenuValidationError(
                `Node field "${fieldId}" of type "select" requires options.`
            );
        }
        if (type !== "select" && chain.optionsValue) {
            throw new NavigationMenuValidationError(
                `Node field "${fieldId}" of type "${type}" does not support options.`
            );
        }

        if (validation.patternValue !== undefined) {
            try {
                new RegExp(validation.patternValue, validation.patternFlagsValue);
            } catch {
                throw new NavigationMenuValidationError(
                    `Node field "${fieldId}" has an invalid pattern.`
                );
            }
        }

        const definition: NodeFieldDefinition = {
            fieldId,
            type,
            label: chain.labelValue ?? fieldId,
            translatable: chain.translatableValue ?? (type === "text" || type === "longText"),
            required: validation.isRequired
        };
        if (chain.descriptionValue !== undefined) {
            definition.description = chain.descriptionValue;
        }
        if (chain.rendererValue !== undefined) {
            definition.renderer = chain.rendererValue;
        }
        if (validation.minLengthValue !== undefined) {
            definition.minLength = validation.minLengthValue;
        }
        if (validation.maxLengthValue !== undefined) {
            definition.maxLength = validation.maxLengthValue;
        }
        if (validation.patternValue !== undefined) {
            definition.pattern = validation.patternValue;
            if (validation.patternFlagsValue !== undefined) {
                definition.patternFlags = validation.patternFlagsValue;
            }
        }
        if (validation.minValue !== undefined) {
            definition.min = validation.minValue;
        }
        if (validation.maxValue !== undefined) {
            definition.max = validation.maxValue;
        }
        if (chain.optionsValue) {
            definition.options = chain.optionsValue;
        }

        this.definitions.set(fieldId, definition);
    }

    public layout(rows: string[][]): void {
        this.layoutRows = rows;
    }

    public getDefinitions(): NodeFieldDefinition[] {
        return Array.from(this.definitions.values());
    }

    public getLayout(): string[][] {
        if (!this.layoutRows) {
            const fieldIds = Array.from(this.definitions.keys());
            return fieldIds.map(fieldId => [fieldId]);
        }
        for (const row of this.layoutRows) {
            for (const fieldId of row) {
                if (!this.definitions.has(fieldId)) {
                    throw new NavigationMenuValidationError(
                        `Node fields layout references unknown field "${fieldId}".`
                    );
                }
            }
        }
        return this.layoutRows;
    }
}
