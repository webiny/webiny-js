import { type ExtensionDefinitionModel } from "./ExtensionDefinitionModel.js";
import { type z } from "zod";
import { type ProjectModel } from "~/models/index.js";
import { ProjectError } from "~/ProjectError.js";

export interface ExtensionInstanceModelContext {
    [key: string]: any;

    project: ProjectModel;
}

/*
 * Parsed params, keyed on the raw params object of the rendered config they were parsed from.
 *
 * Params are parsed once, when the extension is validated. The parse can't happen earlier, while
 * the config is hydrated: a function schema can run `zodSrcPath`, which imports the user's files,
 * and at SDK init the config is read before the env vars those files may read are applied.
 *
 * Every `getProjectConfig()` call builds new instances, but from the same rendered (and cached)
 * config. Keying on its raw params objects lets the instances of later calls start out with the
 * parsed params of an earlier validation. A config rendered again has new objects, so it gets
 * parsed again.
 */
const parsedParamsCache = new WeakMap<object, unknown>();

const canCache = (value: unknown): value is object => {
    return typeof value === "object" && value !== null;
};

export class ExtensionInstanceModel<TParamsSchema extends z.ZodTypeAny> {
    /**
     * The params as rendered from `webiny.config.tsx`, until validation parses them. After a
     * successful `validateParams()` (in this or an earlier `getProjectConfig()` call), the
     * parsed output: defaults and transforms applied, unknown keys stripped.
     */
    public params: z.output<TParamsSchema>;

    constructor(
        public definition: ExtensionDefinitionModel<TParamsSchema>,
        private readonly rawParams: z.input<TParamsSchema>,
        public context: ExtensionInstanceModelContext
    ) {
        // `has()`, not `get() ?? rawParams`: a schema may legitimately parse to `null`/`undefined`.
        const isParsed = canCache(rawParams) && parsedParamsCache.has(rawParams);
        this.params = (
            isParsed ? parsedParamsCache.get(rawParams) : rawParams
        ) as z.output<TParamsSchema>;
    }

    async build() {
        return this.definition.build?.(this.params, this.context);
    }

    async validate() {
        return this.definition.validate?.(this.params);
    }

    async validateParams() {
        if (!this.definition.paramsSchema) {
            return;
        }

        const rawParams = this.rawParams;
        if (canCache(rawParams) && parsedParamsCache.has(rawParams)) {
            // Already parsed (and so valid): an earlier validation of the same rendered config.
            this.params = parsedParamsCache.get(rawParams) as z.output<TParamsSchema>;
            return;
        }

        const paramsSchema =
            typeof this.definition.paramsSchema === "function"
                ? this.definition.paramsSchema(this.context)
                : this.definition.paramsSchema;

        const validationResult = await paramsSchema.safeParseAsync(rawParams);
        if (!validationResult.success) {
            const errorMessages = validationResult.error.issues
                .map((err: { message: string; path: PropertyKey[] }) => {
                    const field = err.path.length > 0 ? `[${err.path.join(".")}] ` : "";
                    return `${field}${err.message}`;
                })
                .join("; ");

            throw ProjectError.from(
                `Validation failed for extension of type %s: ${errorMessages}`,
                this.definition.type
            );
        }

        this.params = validationResult.data;
        if (canCache(rawParams)) {
            parsedParamsCache.set(rawParams, validationResult.data);
        }
    }
}
