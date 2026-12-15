import type { INodeFieldValidation } from "./types.js";

export type ValidatorName = "minLength" | "maxLength" | "pattern" | "min" | "max";

export class NodeFieldValidation implements INodeFieldValidation {
    public isRequired = false;
    public readonly used: ValidatorName[] = [];
    public minLengthValue?: number;
    public maxLengthValue?: number;
    public patternValue?: string;
    public patternFlagsValue?: string;
    public minValue?: number;
    public maxValue?: number;

    public required(): INodeFieldValidation {
        this.isRequired = true;
        return this;
    }

    public minLength(length: number): INodeFieldValidation {
        this.used.push("minLength");
        this.minLengthValue = length;
        return this;
    }

    public maxLength(length: number): INodeFieldValidation {
        this.used.push("maxLength");
        this.maxLengthValue = length;
        return this;
    }

    public pattern(regex: RegExp | string): INodeFieldValidation {
        this.used.push("pattern");
        this.patternValue = typeof regex === "string" ? regex : regex.source;
        this.patternFlagsValue = undefined;
        if (typeof regex !== "string" && regex.flags) {
            this.patternFlagsValue = regex.flags;
        }
        return this;
    }

    public min(value: number): INodeFieldValidation {
        this.used.push("min");
        this.minValue = value;
        return this;
    }

    public max(value: number): INodeFieldValidation {
        this.used.push("max");
        this.maxValue = value;
        return this;
    }
}
