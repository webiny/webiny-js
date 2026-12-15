import type { INodeFieldChain } from "./types.js";
import type { INodeFieldStart } from "./types.js";
import type { INodeFieldValidation } from "./types.js";
import type { NodeFieldOption } from "./types.js";
import type { NodeFieldType } from "./types.js";
import { NodeFieldValidation } from "./NodeFieldValidation.js";

export class NodeFieldChain implements INodeFieldChain, INodeFieldStart {
    public typeValue?: NodeFieldType;
    public labelValue?: string;
    public descriptionValue?: string;
    public rendererValue?: string;
    public translatableValue?: boolean;
    public optionsValue?: NodeFieldOption[];
    public validationValue = new NodeFieldValidation();

    public type(type: NodeFieldType): INodeFieldChain {
        this.typeValue = type;
        return this;
    }

    public label(text: string): INodeFieldChain {
        this.labelValue = text;
        return this;
    }

    public description(text: string): INodeFieldChain {
        this.descriptionValue = text;
        return this;
    }

    public renderer(name: string): INodeFieldChain {
        this.rendererValue = name;
        return this;
    }

    public translatable(value = true): INodeFieldChain {
        this.translatableValue = value;
        return this;
    }

    public options(list: NodeFieldOption[]): INodeFieldChain {
        this.optionsValue = list;
        return this;
    }

    public validation(build: (v: INodeFieldValidation) => INodeFieldValidation): INodeFieldChain {
        build(this.validationValue);
        return this;
    }
}
