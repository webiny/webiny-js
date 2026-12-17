import { type ExtensionMetaProps, type ExtensionParamsSchemaDefinition } from "../types.js";
import { type ExtensionInstanceModelContext } from "./ExtensionInstanceModel.js";
import { ExtensionParamsError } from "./ExtensionParamsError.js";

type Props = Record<string, unknown>;

export type ExtensionParamsResult =
    | {
          success: true;
          /** The parsed params: defaults and transforms applied. What the config stores. */
          params: Props;
          /** What `render` receives: the parsed params plus the meta props the component got. */
          renderProps: Props;
      }
    | {
          success: false;
          /** The params as written. What the config stores, next to the error. */
          params: Props;
          error: ExtensionParamsError;
      };

interface ExtensionParamsParseOptions {
    extensionType: string;
    paramsSchema: ExtensionParamsSchemaDefinition | undefined;
    /** Every prop the extension component got. */
    props: Props;
    /** What a schema function is built with. Missing outside `renderExtensions`. */
    context: ExtensionInstanceModelContext | undefined;
}

/**
 * The parse of the props one extension component got: what its property stores and what its
 * `render` receives. It runs once, with `safeParseAsync`, the first time `result()` is called, and
 * never rejects.
 *
 * The schema sees every prop except `remove`, meta props included: a schema may declare one as a
 * param (`Aws/DefaultRegion` declares `name`), and `z.object` drops those it doesn't declare.
 */
export class ExtensionParamsParse {
    // `satisfies` fails the build when `ExtensionMetaProps` gains a prop that isn't listed here.
    private static readonly META_KEYS = Object.keys({
        name: true,
        remove: true,
        before: true,
        after: true
    } satisfies Record<keyof ExtensionMetaProps, true>) as (keyof ExtensionMetaProps)[];

    private promise: Promise<ExtensionParamsResult> | undefined;

    private constructor(private readonly options: ExtensionParamsParseOptions) {}

    static create(options: ExtensionParamsParseOptions): ExtensionParamsParse {
        return new ExtensionParamsParse(options);
    }

    /** Whether this parse is of the same props, value for value. */
    isFor(props: Props): boolean {
        return ExtensionParamsParse.equals(this.options.props, props);
    }

    result(): Promise<ExtensionParamsResult> {
        if (!this.promise) {
            this.promise = this.run();
        }
        return this.promise;
    }

    private async run(): Promise<ExtensionParamsResult> {
        const { paramsSchema, props } = this.options;
        const meta = this.metaProps();
        const written = this.writtenParams();

        if (!paramsSchema) {
            return { success: true, params: written, renderProps: { ...written, ...meta } };
        }

        try {
            const schema =
                typeof paramsSchema === "function"
                    ? paramsSchema(this.requireContext())
                    : paramsSchema;

            const input = { ...props };
            delete input.remove;
            const result = await schema.safeParseAsync(input);
            if (!result.success) {
                return {
                    success: false,
                    params: written,
                    error: ExtensionParamsError.invalid(result.error.issues)
                };
            }

            if (!ExtensionParamsParse.isObject(result.data)) {
                throw new Error(
                    `The params schema of extension "${this.options.extensionType}" must parse to an object.`
                );
            }

            // A meta prop the schema declares (`Aws/DefaultRegion`'s `name`) is a param, and stays.
            return {
                success: true,
                params: result.data,
                renderProps: { ...result.data, ...meta }
            };
        } catch (error) {
            return { success: false, params: written, error: ExtensionParamsError.thrown(error) };
        }
    }

    private requireContext(): ExtensionInstanceModelContext {
        if (!this.options.context) {
            throw new Error(
                `Extension "${this.options.extensionType}" builds its params schema from the project, ` +
                    `but no project was given to render the config with.`
            );
        }
        return this.options.context;
    }

    /** The props that aren't meta props: the params as written. */
    private writtenParams(): Props {
        const params: Props = {};
        for (const [key, value] of Object.entries(this.options.props)) {
            if (!ExtensionParamsParse.isMetaKey(key)) {
                params[key] = value;
            }
        }
        return params;
    }

    /** The meta props the component got. */
    private metaProps(): Props {
        const meta: Props = {};
        for (const key of ExtensionParamsParse.META_KEYS) {
            if (key in this.options.props) {
                meta[key] = this.options.props[key];
            }
        }
        return meta;
    }

    private static isMetaKey(key: string): boolean {
        return (ExtensionParamsParse.META_KEYS as string[]).includes(key);
    }

    private static isObject(value: unknown): value is Props {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }

    /*
     * Plain objects and arrays compare by value, so props written inline (`items={[...]}`) are the
     * same props on each render. Anything else compares by identity.
     */
    private static equals(a: unknown, b: unknown): boolean {
        if (Object.is(a, b)) {
            return true;
        }

        if (Array.isArray(a) && Array.isArray(b)) {
            return (
                a.length === b.length &&
                a.every((item, index) => ExtensionParamsParse.equals(item, b[index]))
            );
        }

        if (ExtensionParamsParse.isPlainObject(a) && ExtensionParamsParse.isPlainObject(b)) {
            const keys = Object.keys(a);
            return (
                keys.length === Object.keys(b).length &&
                keys.every(key => key in b && ExtensionParamsParse.equals(a[key], b[key]))
            );
        }

        return false;
    }

    private static isPlainObject(value: unknown): value is Props {
        if (typeof value !== "object" || value === null) {
            return false;
        }
        const prototype = Object.getPrototypeOf(value);
        return prototype === Object.prototype || prototype === null;
    }
}
