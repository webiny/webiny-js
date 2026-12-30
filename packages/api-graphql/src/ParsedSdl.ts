import type { GraphQLSchema } from "graphql";
import { isEnumType } from "graphql";
import { isInputObjectType } from "graphql";
import { isInterfaceType } from "graphql";
import { isObjectType } from "graphql";
import { validateSchema } from "graphql";

interface SdlNodeHolder {
    astNode?: unknown;
    extensionASTNodes?: readonly unknown[];
}

/*
 * The SDL a schema was parsed from. Nothing reads it once the schema is built, and it's about three quarters
 * of the schema's memory, so it's always dropped. The checks of the schema, and the line numbers of its errors, depend
 * on the environment.
 */
export class ParsedSdl {
    private constructor(private readonly reportsMistakes: boolean) {}

    /*
     * Checking a schema and keeping its line numbers make it slower to build, so production only does it with DEBUG=true.
     * The bundler replaces NODE_ENV ("production" in `webiny build`, "development" in `webiny watch`),
     * while DEBUG is read when the API runs.
     */
    static fromEnvironment(): ParsedSdl {
        return new ParsedSdl(process.env.NODE_ENV !== "production" || process.env.DEBUG === "true");
    }

    // Faster to parse, but schema errors lose their line numbers.
    get noLocation(): boolean {
        return !this.reportsMistakes;
    }

    /*
     * Whether to build the schema without graphql's own checks. `webiny watch` reports what they find, and saving a
     * model checks the schema in production too. Syntax errors, unknown types and resolvers without a field are found
     * while building, so they always fail.
     */
    get skipsChecks(): boolean {
        return !this.reportsMistakes;
    }

    dropFrom(schema: GraphQLSchema): GraphQLSchema {
        // graphql validates a schema at the first request, and reads the line of a mistake from the parsed SDL.
        // It keeps the result, so validating here keeps the lines. Nothing is thrown until that request.
        if (this.reportsMistakes) {
            validateSchema(schema);
        }

        ParsedSdl.clear(schema);

        for (const directive of schema.getDirectives()) {
            ParsedSdl.clear(directive);
            directive.args.forEach(ParsedSdl.clear);
        }

        for (const type of Object.values(schema.getTypeMap())) {
            ParsedSdl.clear(type);

            if (isObjectType(type) || isInterfaceType(type)) {
                for (const field of Object.values(type.getFields())) {
                    ParsedSdl.clear(field);
                    field.args.forEach(ParsedSdl.clear);
                }
            } else if (isInputObjectType(type)) {
                Object.values(type.getFields()).forEach(ParsedSdl.clear);
            } else if (isEnumType(type)) {
                type.getValues().forEach(ParsedSdl.clear);
            }
        }

        return schema;
    }

    private static clear(holder: SdlNodeHolder): void {
        if (holder.astNode) {
            holder.astNode = undefined;
        }
        if (holder.extensionASTNodes?.length) {
            holder.extensionASTNodes = [];
        }
    }
}
