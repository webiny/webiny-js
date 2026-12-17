import { ProjectError } from "~/ProjectError.js";

/**
 * The key under which a rendered extension entry carries the reason its params didn't parse. It is
 * only there when they didn't: `ExtensionInstanceModel` takes it off and reports it on validation.
 */
export const EXTENSION_PARAMS_ERROR_KEY = "$extensionParamsError";

interface ParamsIssue {
    message: string;
    path: PropertyKey[];
}

type Failure = { type: "invalid"; issues: ParamsIssue[] } | { type: "thrown"; error: unknown };

/**
 * Why an extension's params didn't parse while the config rendered: the schema found them invalid,
 * or building or running the schema threw.
 */
export class ExtensionParamsError {
    private constructor(private readonly failure: Failure) {}

    static invalid(issues: ParamsIssue[]): ExtensionParamsError {
        return new ExtensionParamsError({ type: "invalid", issues });
    }

    static thrown(error: unknown): ExtensionParamsError {
        return new ExtensionParamsError({ type: "thrown", error });
    }

    /**
     * Splits a rendered extension entry into its params and the error stored with them, if any.
     */
    static split(rendered: unknown): { params: unknown; error: ExtensionParamsError | undefined } {
        if (
            typeof rendered !== "object" ||
            rendered === null ||
            !(EXTENSION_PARAMS_ERROR_KEY in rendered)
        ) {
            return { params: rendered, error: undefined };
        }

        const { [EXTENSION_PARAMS_ERROR_KEY]: error, ...params } = rendered as Record<
            string,
            unknown
        >;

        return {
            params,
            error: error instanceof ExtensionParamsError ? error : undefined
        };
    }

    /**
     * What validation throws: `Validation failed for extension of type …` with the schema's issues,
     * or, when the schema threw, that original error.
     */
    toError(extensionType: string): unknown {
        if (this.failure.type === "thrown") {
            return this.failure.error;
        }

        const errorMessages = this.failure.issues
            .map(issue => {
                const field = issue.path.length > 0 ? `[${issue.path.join(".")}] ` : "";
                return `${field}${issue.message}`;
            })
            .join("; ");

        return ProjectError.from(
            `Validation failed for extension of type %s: ${errorMessages}`,
            extensionType
        );
    }
}
