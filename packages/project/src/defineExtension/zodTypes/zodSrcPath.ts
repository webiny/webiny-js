import { type Abstraction } from "@webiny/di";
import { Metadata } from "@webiny/di";
import { z } from "zod";
import fs from "fs";
import path from "path";
import { type IProjectModel } from "~/abstractions/models/index.js";
import { ProjectError } from "~/ProjectError.js";
import { ExtensionSrcResolver } from "~/utils/index.js";

/**
 * TypeScript type for source paths.
 * - `/extensions/${string}` - resolves from project root
 * - `@/${string}` or other tsconfig aliases - resolves using tsconfig.json paths
 * - string (absolute path) - treated as absolute path
 */
export type SrcPath = `/extensions/${string}` | string;

type ZodSrcPathOptions = {
    project: IProjectModel;
    abstraction?: Abstraction<any>;
};

export const zodSrcPath = (options: ZodSrcPathOptions) => {
    const { project, abstraction } = options;

    const getTokenName = (token: symbol) => {
        const str = token.toString();
        return str.replace(/^Symbol\(/, "").replace(/\)$/, "");
    };

    const tokenName = abstraction ? getTokenName(abstraction.token) : undefined;
    const description = abstraction
        ? `Path to a file exporting ${tokenName}. Use "/extensions/..." to resolve from project root, "@/..." for tsconfig path aliases, or provide an absolute path.`
        : `Path: "/extensions/..." resolves from project root, "@/..." resolves using tsconfig path aliases, or provide an absolute path.`;

    return z
        .string()
        .describe(description)
        .transform((val): SrcPath => val as SrcPath)
        .superRefine(async (src, ctx) => {
            // Check if file exists using ExtensionSrcResolver.
            if (!ExtensionSrcResolver.existsSync(src, project)) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: ProjectError.formatMessage(
                        `File not found: %s. Please check the path and try again.`,
                        src
                    )
                });
                return;
            }

            // Ensure the resolved path points to a file, not a directory.
            const absolutePath = ExtensionSrcResolver.resolvePath(src, project);
            if (fs.statSync(absolutePath).isDirectory()) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: ProjectError.formatMessage(
                        `Expected a file but got a directory: %s. Please provide a path to a specific file.`,
                        src
                    )
                });
                return;
            }

            // If abstraction validation is required
            if (abstraction) {
                const absoluteSrcPath = ExtensionSrcResolver.resolvePath(src, project);
                const exportName = path
                    .basename(absoluteSrcPath)
                    .replace(path.extname(absoluteSrcPath), "");

                const exportedImplementation = await ExtensionSrcResolver.importFromPath(
                    src,
                    project
                );

                if (!exportedImplementation) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: ProjectError.formatMessage(
                            `The file %s must export a class named %s or as a default export.`,
                            src,
                            exportName
                        )
                    });
                    return;
                }

                const metadata = new Metadata(exportedImplementation);
                const metadataName = metadata.getAbstraction().toString();
                const defName = abstraction.toString();
                const isCorrectAbstraction = metadataName === defName;

                if (!isCorrectAbstraction) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: ProjectError.formatMessage(
                            `The class %s in %s must implement the %s interface.`,
                            exportName,
                            src,
                            tokenName || ""
                        )
                    });
                }
            }
        });
};
