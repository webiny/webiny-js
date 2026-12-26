/**
 * Webiny-specific oxlint rules.
 *
 * 1. no-inline-class-in-create-implementation
 *    Forbids inline `class` expressions passed to `createImplementation(...)`.
 *    Bad:  createImplementation({ implementation: class Foo { ... } })
 *    Good: class Foo { ... }
 *          createImplementation({ implementation: Foo })
 *
 * 2. require-implements-on-create-implementation
 *    The class passed to `X.createImplementation({ implementation: Foo })` must
 *    declare an `implements` clause (either `X.Interface` or the raw interface,
 *    e.g. `IEventType<T>`).
 *    Bad:  class Foo { ... }
 *          EventType.createImplementation({ implementation: Foo })
 *    Good: class Foo implements EventType.Interface { ... }
 *          EventType.createImplementation({ implementation: Foo })
 *
 *    AST-only (no type info): matches the class declaration by name within the
 *    same file and checks that *some* `implements` clause is present — it cannot
 *    verify the interface is the correct one (structural typing, generics, and
 *    `X.Interface` vs `IX<T>` aliases make that infeasible without type info).
 *    Imported classes (declaration not visible in the file) are skipped.
 *
 * 3. one-import-per-line (fixable)
 *    An `import` declaration has at most one specifier. The fix splits it into one declaration per specifier.
 *
 * 4. no-multiline-ternary
 *    A `?:` expression must fit on one line. Use `if` statements or an early-return function.
 *
 * 5. no-inline-conditional-spread
 *    Forbids `...(cond ? {...} : {})`, `...(cond && {...})` and `...(x ?? {})` (also under `as`) inside object literals.
 *
 * 6. comment-style (fixable)
 *    `//` runs on adjacent lines become one `/* *\/` block, `/** *\/` is never used, a one-line `/* *\/` becomes `//`,
 *    and every comment ends with `.`, `?`, `!` or `:`. Directive comments and trailing comments are skipped.
 *
 * 7. no-template-classname
 *    `className` must not be a template literal with expressions or a string concatenation. Use `cn(...)`.
 *
 * 8. no-planning-ids
 *    Forbids private planning ids (`R12`, `D4`, `Q68.5`, `QBZ-7`) in comments and string literals.
 */

function isCreateImplementationCallee(callee: any): boolean {
    if (callee?.type === "Identifier" && callee.name === "createImplementation") {
        return true;
    }
    if (
        callee?.type === "MemberExpression" &&
        callee.property?.type === "Identifier" &&
        callee.property.name === "createImplementation"
    ) {
        return true;
    }
    return false;
}

// Turn an Identifier / MemberExpression into a dotted name string, or null.
function exprToName(node: any): string | null {
    if (!node) {
        return null;
    }
    if (node.type === "Identifier") {
        return node.name;
    }
    if (node.type === "MemberExpression" && node.property?.type === "Identifier") {
        const object = exprToName(node.object);
        return object ? `${object}.${node.property.name}` : null;
    }
    return null;
}

// The object the method is called on: `EventType` in `EventType.createImplementation(...)`.
function calleeObjectName(callee: any): string | null {
    if (callee?.type === "MemberExpression") {
        return exprToName(callee.object);
    }
    return null;
}

// Extract `implementation:` identifier name from the first argument object, or null.
function implementationArgName(node: any): string | null {
    const firstArg = node.arguments?.[0];
    if (firstArg?.type !== "ObjectExpression") {
        return null;
    }
    for (const prop of firstArg.properties) {
        if (
            prop.type === "Property" &&
            prop.key?.type === "Identifier" &&
            prop.key.name === "implementation"
        ) {
            return prop.value?.type === "Identifier" ? prop.value.name : null;
        }
    }
    return null;
}

function classImplementsNames(node: any): string[] {
    const clauses = node.implements ?? [];
    return clauses
        .map((clause: any) => exprToName(clause.expression))
        .filter((name: string | null): name is string => name !== null);
}

const noInlineClass = {
    meta: {
        type: "problem",
        docs: { description: "Disallow inline class expressions inside createImplementation()" },
        messages: {
            inlineClass:
                "Do not define a class inline inside createImplementation(). Declare the class separately and pass it by reference."
        },
        schema: []
    },
    create(context: any) {
        return {
            ClassExpression(node: any) {
                const ancestors =
                    typeof context.sourceCode?.getAncestors === "function"
                        ? context.sourceCode.getAncestors(node)
                        : [];
                for (const ancestor of ancestors) {
                    if (
                        ancestor?.type === "CallExpression" &&
                        isCreateImplementationCallee(ancestor.callee)
                    ) {
                        context.report({ node, messageId: "inlineClass" });
                        return;
                    }
                }
            }
        };
    }
};

const requireImplements = {
    meta: {
        type: "problem",
        docs: {
            description:
                "Require the class passed to X.createImplementation() to declare `implements X.Interface`"
        },
        messages: {
            missingImplements:
                "Class '{{className}}' passed to {{object}}.createImplementation() must declare an `implements` clause (e.g. `implements {{object}}.Interface` or the raw interface)."
        },
        schema: []
    },
    create(context: any) {
        // className -> { class node, its `implements` names }, collected across the file.
        const classes = new Map<string, { node: any; implemented: string[] }>();
        // Deferred checks collected at call sites.
        const pending: Array<{ className: string; object: string }> = [];

        function recordClass(node: any) {
            if (node.id?.type === "Identifier") {
                classes.set(node.id.name, { node, implemented: classImplementsNames(node) });
            }
        }

        return {
            ClassDeclaration: recordClass,
            ClassExpression: recordClass,
            CallExpression(node: any) {
                if (!isCreateImplementationCallee(node.callee)) {
                    return;
                }
                const object = calleeObjectName(node.callee);
                const className = implementationArgName(node);
                // Skip non-`X.method()` calls or non-identifier implementations.
                if (!object || !className) {
                    return;
                }
                pending.push({ className, object });
            },
            "Program:exit"() {
                for (const { className, object } of pending) {
                    const entry = classes.get(className);
                    // Class declaration not found in this file (imported) — cannot check.
                    if (entry === undefined) {
                        continue;
                    }
                    // AST-only: we can't verify the interface is the *right* one
                    // (structural typing, generics, `X.Interface` vs `IX<T>` aliases).
                    // Enforce only that the class declares *an* interface. Report on the
                    // class declaration so a disable directive sits above the class.
                    if (entry.implemented.length === 0) {
                        context.report({
                            node: entry.node,
                            messageId: "missingImplements",
                            data: { className, object }
                        });
                    }
                }
            }
        };
    }
};

const DIRECTIVE =
    /^\s*(oxlint-|eslint-|@vitest|@ts-|prettier-ignore|istanbul|[#@]__PURE__|@jsx|@license|@preserve|\/\s*<reference)/;

function isDirective(comment: any): boolean {
    return DIRECTIVE.test(comment.value);
}

const oneImportPerLine = {
    meta: {
        type: "suggestion",
        fixable: "code",
        docs: { description: "Allow one specifier per import declaration" },
        messages: { many: "Import one name per line: split this declaration." },
        schema: []
    },
    create(context: any) {
        const sourceCode = context.sourceCode;
        return {
            ImportDeclaration(node: any) {
                const specifiers = node.specifiers ?? [];
                if (specifiers.length < 2) {
                    return;
                }
                const hasAttributes = (node.attributes ?? []).length > 0;
                context.report({
                    node,
                    messageId: "many",
                    fix: hasAttributes
                        ? undefined
                        : (fixer: any) => {
                              const from = sourceCode.getText(node.source);
                              const typeKeyword = node.importKind === "type" ? "type " : "";
                              const lines = specifiers.map((specifier: any) => {
                                  if (specifier.type === "ImportDefaultSpecifier") {
                                      return `import ${typeKeyword}${specifier.local.name} from ${from};`;
                                  }
                                  if (specifier.type === "ImportNamespaceSpecifier") {
                                      return `import ${typeKeyword}* as ${specifier.local.name} from ${from};`;
                                  }
                                  return `import ${typeKeyword}{ ${sourceCode.getText(specifier)} } from ${from};`;
                              });
                              return fixer.replaceText(node, lines.join("\n"));
                          }
                });
            }
        };
    }
};

const noMultilineTernary = {
    meta: {
        type: "suggestion",
        docs: { description: "Disallow ternaries that span more than one line" },
        messages: { multiline: "Do not wrap a ternary across lines. Use `if` statements instead." },
        schema: []
    },
    create(context: any) {
        return {
            ConditionalExpression(node: any) {
                if (node.loc.start.line !== node.loc.end.line) {
                    context.report({ node, messageId: "multiline" });
                }
            }
        };
    }
};

function isConditionalLike(node: any): boolean {
    if (!node) {
        return false;
    }
    if (node.type === "ConditionalExpression") {
        return true;
    }
    if (node.type === "LogicalExpression") {
        return node.left?.type === "ObjectExpression" || node.right?.type === "ObjectExpression";
    }
    if (node.type === "TSAsExpression" || node.type === "TSNonNullExpression") {
        return isConditionalLike(node.expression);
    }
    return false;
}

const noInlineConditionalSpread = {
    meta: {
        type: "suggestion",
        docs: { description: "Disallow conditional spreads inside object literals" },
        messages: {
            spread: "Do not spread a conditional inside an object literal. Declare the object, then add the key in an `if`."
        },
        schema: []
    },
    create(context: any) {
        return {
            "ObjectExpression > SpreadElement"(node: any) {
                if (isConditionalLike(node.argument)) {
                    context.report({ node, messageId: "spread" });
                }
            }
        };
    }
};

function lastTextLine(raw: string): string {
    const lines = raw.split("\n").map(line => line.replace(/^\s*\*+\s?/, "").trim());
    for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i]) {
            return lines[i];
        }
    }
    return "";
}

const commentStyle = {
    meta: {
        type: "suggestion",
        fixable: "code",
        docs: { description: "Enforce the comment format" },
        messages: {
            run: "Use one `/* */` block instead of consecutive `//` lines.",
            jsdoc: "Do not use `/** */`. Use `//` or `/* */`.",
            oneLineBlock: "Use `//` for a single-line comment.",
            period: "End the comment with a period."
        },
        schema: []
    },
    create(context: any) {
        const sourceCode = context.sourceCode;
        const text: string = sourceCode.text;

        function isTrailing(comment: any): boolean {
            const lineStart = text.lastIndexOf("\n", comment.range[0] - 1) + 1;
            return text.slice(lineStart, comment.range[0]).trim() !== "";
        }

        function endsProperly(last: string): boolean {
            if (/[.?!:]$/.test(last)) {
                return true;
            }
            if (/(;|\{|\}|=>)$/.test(last) || /https?:\/\/\S+$/.test(last)) {
                return true;
            }
            return false;
        }

        function checkPeriod(comment: any, last: string, insertAt: number) {
            if (endsProperly(last)) {
                return;
            }
            const fixable = /[A-Za-z0-9)`]$/.test(last);
            context.report({
                loc: comment.loc,
                messageId: "period",
                fix: fixable
                    ? (fixer: any) => fixer.insertTextAfterRange([insertAt - 1, insertAt], ".")
                    : undefined
            });
        }

        function blockTextEnd(comment: any): number {
            const bodyEnd = comment.range[1] - 2;
            let p = bodyEnd;
            while (p > comment.range[0] && /\s/.test(text[p - 1])) {
                p--;
            }
            return p;
        }

        return {
            "Program:exit"() {
                const comments: any[] = sourceCode.getAllComments();
                for (let i = 0; i < comments.length; i++) {
                    const comment = comments[i];
                    if (isDirective(comment) || isTrailing(comment)) {
                        continue;
                    }
                    if (comment.type === "Line") {
                        let j = i;
                        while (
                            j + 1 < comments.length &&
                            comments[j + 1].type === "Line" &&
                            !isDirective(comments[j + 1]) &&
                            !isTrailing(comments[j + 1]) &&
                            comments[j + 1].loc.start.line === comments[j].loc.end.line + 1
                        ) {
                            j++;
                        }
                        const lastComment = comments[j];
                        if (j > i) {
                            const run = comments.slice(i, j + 1);
                            context.report({
                                loc: { start: comment.loc.start, end: lastComment.loc.end },
                                messageId: "run",
                                fix: (fixer: any) => {
                                    const indent = " ".repeat(comment.loc.start.column);
                                    const body = run
                                        .map((c: any) => `${indent} * ${c.value.trim()}`.trimEnd())
                                        .join("\n");
                                    return fixer.replaceTextRange(
                                        [comment.range[0], lastComment.range[1]],
                                        `/*\n${body}\n${indent} */`
                                    );
                                }
                            });
                            i = j;
                            continue;
                        }
                        const last = comment.value.trim();
                        if (last) {
                            checkPeriod(
                                comment,
                                last,
                                comment.range[0] + 2 + comment.value.trimEnd().length
                            );
                        }
                        continue;
                    }
                    const raw = text.slice(comment.range[0], comment.range[1]);
                    if (raw.startsWith("/**")) {
                        context.report({
                            loc: comment.loc,
                            messageId: "jsdoc",
                            fix: (fixer: any) =>
                                fixer.replaceTextRange(
                                    [comment.range[0], comment.range[0] + 3],
                                    "/*"
                                )
                        });
                        continue;
                    }
                    if (comment.loc.start.line === comment.loc.end.line) {
                        context.report({
                            loc: comment.loc,
                            messageId: "oneLineBlock",
                            fix: (fixer: any) =>
                                fixer.replaceTextRange(comment.range, `// ${comment.value.trim()}`)
                        });
                        continue;
                    }
                    const last = lastTextLine(raw.slice(2, -2));
                    if (last) {
                        checkPeriod(comment, last, blockTextEnd(comment));
                    }
                }
            }
        };
    }
};

const noTemplateClassName = {
    meta: {
        type: "suggestion",
        docs: { description: "Disallow template-literal or concatenated className" },
        messages: {
            template: "Compose class names with `cn(...)`, not a template literal or `+`."
        },
        schema: []
    },
    create(context: any) {
        return {
            JSXAttribute(node: any) {
                if (node.name?.type !== "JSXIdentifier" || node.name.name !== "className") {
                    return;
                }
                const expression = node.value?.expression;
                if (!expression) {
                    return;
                }
                const isTemplate =
                    expression.type === "TemplateLiteral" && expression.expressions.length > 0;
                const isConcat =
                    expression.type === "BinaryExpression" && expression.operator === "+";
                if (isTemplate || isConcat) {
                    context.report({ node, messageId: "template" });
                }
            }
        };
    }
};

const PLANNING_ID = /\b(R\d{1,3}[a-z]?|D\d{1,3}|Q\d{1,3}(\.\d+)?|QBZ-\d+)\b/;

const noPlanningIds = {
    meta: {
        type: "problem",
        docs: { description: "Disallow private planning ids in comments and strings" },
        messages: {
            id: "Remove the planning id '{{id}}': readers cannot open the planning documents."
        },
        schema: []
    },
    create(context: any) {
        function check(loc: any, value: string) {
            const match = PLANNING_ID.exec(value);
            if (match) {
                context.report({ loc, messageId: "id", data: { id: match[0] } });
            }
        }
        return {
            "Program:exit"() {
                for (const comment of context.sourceCode.getAllComments()) {
                    check(comment.loc, comment.value);
                }
            },
            Literal(node: any) {
                if (typeof node.value === "string") {
                    check(node.loc, node.value);
                }
            },
            TemplateElement(node: any) {
                check(node.loc, node.value?.cooked ?? node.value?.raw ?? "");
            }
        };
    }
};

const plugin = {
    meta: { name: "webiny" },
    rules: {
        "no-inline-class-in-create-implementation": noInlineClass,
        "require-implements-on-create-implementation": requireImplements,
        "one-import-per-line": oneImportPerLine,
        "no-multiline-ternary": noMultilineTernary,
        "no-inline-conditional-spread": noInlineConditionalSpread,
        "comment-style": commentStyle,
        "no-template-classname": noTemplateClassName,
        "no-planning-ids": noPlanningIds
    }
};

export default plugin;
