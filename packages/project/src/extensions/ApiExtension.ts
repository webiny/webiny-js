import { defineExtension } from "~/defineExtension/index.js";
import { zodSrcPath } from "~/defineExtension/index.js";
import { ExtensionSrcResolver } from "~/index.js";
import { z } from "zod";
import path from "path";
import { Node, Project, ArrayLiteralExpression } from "ts-morph";
import crypto from "crypto";
import { hasDefaultExport } from "./hasDefaultExport.js";

export const ApiExtension = defineExtension({
    type: "Api/Extension",
    tags: { runtimeContext: "app-build", appName: "api", hosting: "all" },
    description:
        "Add any API extension. With `root`, it registers once in the API's root container, when the API starts.",
    multiple: true,
    paramsSchema: ({ project }) => {
        return z.object({
            src: zodSrcPath({ project }),
            exportName: z.string().optional(),
            /*
             * Register once, in the API's root container, when the API starts, instead of in every
             * request's container: for what must exist before any request, such as what the
             * database connections the root builds use. Everything a request resolves sees it.
             */
            root: z.boolean().optional()
        });
    },
    async build(params, ctx) {
        const extensionsTsFilePath = ctx.project.paths.workspaceFolder
            .join("apps", "api", "graphql", "src", "extensions.ts")
            .toString();

        const { src: extensionFilePath } = params;

        // Resolve to absolute path for file operations.
        const absoluteExtensionFilePath = ExtensionSrcResolver.resolvePath(
            extensionFilePath,
            ctx.project
        );

        const extensionFileName = path.basename(absoluteExtensionFilePath);

        // Export name is always the file name without extension.
        const exportName = params.exportName ?? path.parse(extensionFileName).name;

        // Alias name is "ApiExtension_" + hash of the file path. This way we
        // avoid potential naming conflicts and keep the identifier constant.
        // A root extension's alias differs from the same file's request-time one.
        const hash = crypto
            .createHash("sha256")
            .update(params.root ? `root:${extensionFilePath}` : extensionFilePath)
            .digest("hex");
        const exportNameAlias = `ApiExtension_${hash.slice(-10)}`;

        // Calculate import path relative to `extensions.ts` file.
        const importPath = path
            .relative(path.dirname(extensionsTsFilePath), absoluteExtensionFilePath)
            .replace(/\.tsx?$/, ".js");

        const project = new Project();
        project.addSourceFileAtPath(extensionsTsFilePath);

        const source = project.getSourceFileOrThrow(extensionsTsFilePath);

        const existingImportDeclaration = source.getImportDeclaration(importPath);
        if (existingImportDeclaration) {
            return;
        }

        let index = 1;

        const importDeclarations = source.getImportDeclarations();
        if (importDeclarations.length) {
            const last = importDeclarations[importDeclarations.length - 1];
            index = last.getChildIndex() + 1;
        }

        // Check if the file has a default export using AST parsing.
        const extensionProject = new Project();
        extensionProject.addSourceFileAtPath(absoluteExtensionFilePath);
        const extensionSource = extensionProject.getSourceFileOrThrow(absoluteExtensionFilePath);

        // Support both default and named exports.
        if (hasDefaultExport(extensionSource)) {
            source.insertImportDeclaration(index, {
                defaultImport: exportNameAlias,
                moduleSpecifier: importPath
            });
        } else {
            source.insertImportDeclaration(index, {
                namedImports: [{ name: exportName, alias: exportNameAlias }],
                moduleSpecifier: importPath
            });
        }

        const pluginsArray = source.getFirstDescendant(node =>
            Node.isArrayLiteralExpression(node)
        ) as ArrayLiteralExpression;

        // Root extensions get their own plugin type: the API applies them once, to its root
        // container, and its requests skip them (see `registerRootExtensions`).
        const pluginFactory = params.root
            ? "createRegisterRootExtensionPlugin"
            : "createRegisterExtensionPlugin";

        pluginsArray.addElement(
            `\n${pluginFactory}(ctx => {\n\tregisterExtension(ctx.container, ${exportNameAlias});\n})`
        );

        {
            let index = 1;

            const importDeclarations = source.getImportDeclarations();
            if (importDeclarations.length) {
                const last = importDeclarations[importDeclarations.length - 1];
                index = last.getChildIndex() + 1;
            }

            const registerExtensionPluginImportPath =
                "@webiny/handler/plugins/RegisterExtensionPlugin.js";
            const existingRegisterExtensionPluginImport = source.getImportDeclaration(
                registerExtensionPluginImportPath
            );
            if (!existingRegisterExtensionPluginImport) {
                source.insertImportDeclaration(index, {
                    namedImports: [pluginFactory],
                    moduleSpecifier: registerExtensionPluginImportPath
                });
            } else if (
                !existingRegisterExtensionPluginImport
                    .getNamedImports()
                    .some(i => i.getName() === pluginFactory)
            ) {
                // BuildParam imports `createRegisterBuildParamPlugin` from the same path.
                existingRegisterExtensionPluginImport.addNamedImport(pluginFactory);
            }
        }

        await source.save();
    }
});
