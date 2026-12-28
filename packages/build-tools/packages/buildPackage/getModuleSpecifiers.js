import { parseSync } from "oxc-parser";

// Matches one string literal. `"./" + name + "/x"` must not match.
const STRING_LITERAL = /^(["'])((?:(?!\1).)*)\1$/s;

export const getModuleSpecifiers = (filePath, content) => {
    const { module, errors } = parseSync(filePath, content);

    // `parseSync` does not throw on a syntax error, and the import list is then incomplete.
    if (errors.length > 0) {
        throw new Error(`Could not parse ${filePath}: ${errors[0].message}`);
    }

    const { staticImports, staticExports, dynamicImports } = module;
    const specifiers = new Set();

    for (const staticImport of staticImports) {
        specifiers.add(staticImport.moduleRequest.value);
    }

    for (const staticExport of staticExports) {
        for (const entry of staticExport.entries) {
            if (entry.moduleRequest) {
                specifiers.add(entry.moduleRequest.value);
            }
        }
    }

    for (const dynamicImport of dynamicImports) {
        const { start, end } = dynamicImport.moduleRequest;
        const literal = content.slice(start, end).match(STRING_LITERAL);
        if (literal) {
            specifiers.add(literal[2]);
        }
    }

    return specifiers;
};
