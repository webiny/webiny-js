import fs from "fs";
import os from "os";
import path from "path";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ApiExtension } from "~/extensions/ApiExtension.js";
import { BuildParam } from "~/extensions/ApiBuildParam.js";

const EXTENSIONS_TS = `import { registerExtension } from "@webiny/project/utils/registerExtension.js";

export const extensions = () => {
    return [];
};
`;

const tempDirs: string[] = [];

afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

function createProject() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "wby-api-extension-root-"));
    tempDirs.push(root);

    const apiSrc = path.join(root, "workspace", "apps", "api", "graphql", "src");
    fs.mkdirSync(apiSrc, { recursive: true });
    fs.writeFileSync(path.join(apiSrc, "extensions.ts"), EXTENSIONS_TS);
    // No tsconfig: the extension's path is taken as absolute.
    fs.writeFileSync(path.join(root, "tsconfig.json"), "{}");

    const extensionFile = (name: string) => {
        const file = path.join(root, "extensions", `${name}.ts`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, `export const ${name} = {};\n`);
        return file;
    };

    const folder = (base: string) => ({
        join: (...parts: string[]) => folder(path.join(base, ...parts)),
        toString: () => base
    });
    const project = {
        paths: {
            rootFolder: folder(root),
            tsConfigFile: folder(path.join(root, "tsconfig.json")),
            workspaceFolder: folder(path.join(root, "workspace"))
        }
    };
    const extensions = () => fs.readFileSync(path.join(apiSrc, "extensions.ts"), "utf8");
    return { project, extensionFile, extensions };
}

describe("Api.Extension with root", () => {
    it("registers a root extension with its own plugin type, next to a request-time one and a build param", async () => {
        const { project, extensionFile, extensions } = createProject();
        const build = ApiExtension.def.build!;
        const ctx = { project } as unknown as Parameters<typeof build>[1];
        const buildParam = BuildParam.def.build!;

        await build({ src: extensionFile("RootThing"), exportName: "RootThing", root: true }, ctx);
        await build({ src: extensionFile("RequestThing"), exportName: "RequestThing" }, ctx);
        await buildParam(
            { paramName: "SqlConnectionType/default", value: "acme" },
            ctx as unknown as Parameters<typeof buildParam>[1]
        );

        const source = extensions();
        expect(source.match(/createRegisterRootExtensionPlugin\(ctx =>/g)).toHaveLength(1);
        expect(source.match(/createRegisterExtensionPlugin\(ctx =>/g)).toHaveLength(1);
        expect(source.match(/createRegisterBuildParamPlugin\(ctx =>/g)).toHaveLength(1);
        // One import of the three factories, from the handler's plugins module.
        expect(source).toMatch(
            /import \{[^}]*createRegisterRootExtensionPlugin[^}]*\} from "@webiny\/handler\/plugins\/RegisterExtensionPlugin\.js";/
        );
        expect(
            source.match(/@webiny\/handler\/plugins\/RegisterExtensionPlugin\.js/g)
        ).toHaveLength(1);
    });

    it("adds a root extension once, however many components render it", async () => {
        const { project, extensionFile, extensions } = createProject();
        const build = ApiExtension.def.build!;
        const ctx = { project } as unknown as Parameters<typeof build>[1];
        const src = extensionFile("RootThing");

        await build({ src, exportName: "RootThing", root: true }, ctx);
        await build({ src, exportName: "RootThing", root: true }, ctx);

        expect(extensions().match(/registerExtension\(ctx\.container/g)).toHaveLength(1);
    });
});
