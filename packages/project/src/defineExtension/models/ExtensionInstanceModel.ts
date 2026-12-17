import { type ExtensionDefinitionModel } from "./ExtensionDefinitionModel.js";
import { type z } from "zod";
import { type ProjectModel } from "~/models/index.js";
import { ExtensionParamsError } from "./ExtensionParamsError.js";

export interface ExtensionInstanceModelContext {
    [key: string]: any;

    project: ProjectModel;
}

export class ExtensionInstanceModel<TParamsSchema extends z.ZodTypeAny> {
    /**
     * The parsed params: defaults and transforms applied, unknown keys stripped. Each extension
     * component parses its props while the config renders, and the rendered config stores the
     * result, so they are parsed whether or not validation ran.
     *
     * When the params didn't parse, they are the params as written, and `validateParams()` throws.
     */
    public params: z.output<TParamsSchema>;

    private readonly paramsError: ExtensionParamsError | undefined;

    constructor(
        public definition: ExtensionDefinitionModel<TParamsSchema>,
        renderedParams: unknown,
        public context: ExtensionInstanceModelContext
    ) {
        const { params, error } = ExtensionParamsError.split(renderedParams);
        this.params = params as z.output<TParamsSchema>;
        this.paramsError = error;
    }

    async build() {
        return this.definition.build?.(this.params, this.context);
    }

    async validate() {
        return this.definition.validate?.(this.params);
    }

    /**
     * Reports why the params didn't parse while the config rendered. Parses nothing itself.
     */
    async validateParams() {
        if (this.paramsError) {
            throw this.paramsError.toError(this.definition.type);
        }
    }
}
