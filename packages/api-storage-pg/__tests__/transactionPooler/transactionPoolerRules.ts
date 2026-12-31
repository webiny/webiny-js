/**
 * The SQL rules Webiny's Postgres code keeps so it can run behind a transaction-mode connection
 * pooler, as the hosted Postgres providers put in front of their databases. Such a pooler hands
 * each transaction to whichever database connection is free, so anything that outlives a
 * transaction stays on that connection for the next client (measured on two providers' poolers):
 *
 * - a session `SET` (or `set_config(…, false)`) leaks to other clients: use `SET LOCAL` in a
 *   transaction, or a role setting;
 * - knex's `searchPath` option runs a session `SET search_path` on every new connection;
 * - a named prepared statement may meet another client's statement of the same name, and return
 *   that client's rows (some poolers keep them apart, but not every pooler does);
 * - a session advisory lock (`pg_advisory_lock`) stays held after the client leaves: use
 *   `pg_advisory_xact_lock`;
 * - `LISTEN` only hears notifications on the connection it ran on;
 * - a temporary table stays on the connection, where the next client may find it or collide with
 *   it: create it with `ON COMMIT DROP`, inside the transaction that uses it.
 */

export type TransactionPoolerRule =
    | "session-set"
    | "search-path-option"
    | "named-prepared-statement"
    | "session-advisory-lock"
    | "listen"
    | "temporary-table";

export interface TransactionPoolerViolation {
    rule: TransactionPoolerRule;
    line: number;
    text: string;
}

interface StringPart {
    value: string;
    line: number;
}

interface ScannedSource {
    /** The source with comments removed and every string or template literal replaced by `""`. */
    code: string;
    /** Every string and template literal; a template's parts joined by `?`. */
    strings: StringPart[];
}

/* Characters after which a `/` starts a regular expression, not a division. */
const REGEX_PRECEDERS = new Set(["", "(", ",", "=", ":", "[", "!", "&", "|", "?", "{", "}", ";"]);

/**
 * Splits TypeScript source into code and string literals, skipping comments and regular
 * expressions. Not a parser: enough for the sources it checks, where a regex follows one of
 * `REGEX_PRECEDERS` or `return`.
 */
export const scanSource = (source: string): ScannedSource => {
    const strings: StringPart[] = [];
    let index = 0;

    const lineStarts = [0];
    for (let i = 0; i < source.length; i++) {
        if (source[i] === "\n") {
            lineStarts.push(i + 1);
        }
    }
    const lineAt = (position: number) => {
        let low = 0;
        let high = lineStarts.length - 1;
        while (low < high) {
            const middle = Math.ceil((low + high) / 2);
            if (lineStarts[middle] <= position) {
                low = middle;
            } else {
                high = middle - 1;
            }
        }
        return low + 1;
    };

    /* Reads code until the end, or until an unmatched `}` (the end of a `${…}`). */
    const readCode = (inTemplate: boolean): string => {
        let code = "";
        let depth = 0;
        let lastSignificant = "";
        while (index < source.length) {
            const char = source[index];
            const next = source[index + 1];
            if (char === "/" && next === "/") {
                while (index < source.length && source[index] !== "\n") {
                    index++;
                }
                continue;
            }
            if (char === "/" && next === "*") {
                const end = source.indexOf("*/", index + 2);
                const comment = source.slice(index, end === -1 ? source.length : end + 2);
                code += comment.replace(/[^\n]/g, " ");
                index = end === -1 ? source.length : end + 2;
                continue;
            }
            if (char === "'" || char === '"') {
                const start = index;
                index++;
                let value = "";
                while (index < source.length && source[index] !== char) {
                    if (source[index] === "\\") {
                        value += source[index + 1];
                        index += 2;
                        continue;
                    }
                    value += source[index];
                    index++;
                }
                index++;
                strings.push({ value, line: lineAt(start) });
                code += '""';
                lastSignificant = '"';
                continue;
            }
            if (char === "`") {
                code += readTemplate();
                lastSignificant = '"';
                continue;
            }
            const endsReturn = /\breturn$/.test(code.trimEnd());
            if (char === "/" && (REGEX_PRECEDERS.has(lastSignificant) || endsReturn)) {
                index++;
                let inClass = false;
                while (index < source.length) {
                    const c = source[index];
                    if (c === "\\") {
                        index += 2;
                        continue;
                    }
                    if (c === "[") {
                        inClass = true;
                    } else if (c === "]") {
                        inClass = false;
                    } else if (c === "/" && !inClass) {
                        break;
                    } else if (c === "\n") {
                        break;
                    }
                    index++;
                }
                index++;
                while (/[a-z]/i.test(source[index] || "")) {
                    index++;
                }
                code += "/regex/";
                lastSignificant = "/";
                continue;
            }
            if (inTemplate) {
                if (char === "{") {
                    depth++;
                } else if (char === "}") {
                    if (depth === 0) {
                        index++;
                        return code;
                    }
                    depth--;
                }
            }
            code += char;
            if (!/\s/.test(char)) {
                lastSignificant = char;
            }
            index++;
        }
        return code;
    };

    /* Reads a template literal from its opening backtick; returns the code inside its `${…}`. */
    const readTemplate = (): string => {
        const start = index;
        index++;
        let value = "";
        let code = '""';
        while (index < source.length && source[index] !== "`") {
            if (source[index] === "\\") {
                value += source[index + 1];
                index += 2;
                continue;
            }
            if (source[index] === "$" && source[index + 1] === "{") {
                index += 2;
                code += ` ${readCode(true)} `;
                value += "?";
                continue;
            }
            value += source[index];
            index++;
        }
        index++;
        strings.push({ value, line: lineAt(start) });
        return code;
    };

    const code = readCode(false);
    return { code, strings };
};

/*
 * A session `SET name = …` / `SET name TO …`; `SET LOCAL`, `SET TRANSACTION` and `SET CONSTRAINTS`
 * are scoped to the transaction. Keywords in SQL's all-caps or all-lowercase only, so a sentence
 * such as "Set WEBINY_PG_HOST to …" isn't taken for one.
 */
const SESSION_SET =
    /^(?:SET|set)\s+(?!(?:LOCAL|local|TRANSACTION|transaction|CONSTRAINTS|constraints)\b)(?:(?:SESSION|session)\s+)?("?[A-Za-z_][\w.]*"?)\s*(=|TO\b|to\b)/;
const SESSION_SET_CONFIG = /\bset_config\s*\([^)]*,\s*false\s*\)/i;
const SESSION_ADVISORY_LOCK = /\bpg_(try_)?advisory_lock(_shared)?\s*\(/i;
const LISTEN = /^(listen|unlisten)\s+\S/i;
const PREPARE = /^(prepare\s+[a-z_"]|execute\s+[a-z_"][\w"]*\s*(\(|;|$))/i;
/*
 * `CREATE [GLOBAL | LOCAL] TEMP[ORARY] TABLE`, or `SELECT … INTO TEMP[ORARY]`, unless the table is
 * dropped with the transaction (`ON COMMIT DROP`).
 */
const TEMPORARY_TABLE =
    /^(create\s+(?:(?:global|local)\s+)?(temp|temporary)\s+table\b|select\b[\s\S]*\binto\s+(temp|temporary)\b)/i;
// Setting it, as a key, a shorthand or an assignment. Reading `config.searchPath` runs no `SET`.
const SEARCH_PATH_OPTION = /(?<!\.)\bsearchPath\b|\.searchPath\s*(?:\?\?|\|\||&&)?=(?!=)/g;
const ON_COMMIT_DROP = /\bon\s+commit\s+drop\b/i;

const statements = (sql: string) => sql.split(";").map(statement => statement.trim());

const lineOf = (code: string, offset: number) => code.slice(0, offset).split("\n").length;

/** Every place in `source` that breaks a transaction-pooler rule. */
export const findTransactionPoolerViolations = (source: string): TransactionPoolerViolation[] => {
    const { code, strings } = scanSource(source);
    const violations: TransactionPoolerViolation[] = [];

    for (const { value, line } of strings) {
        const text = value.trim().slice(0, 80);
        if (statements(value).some(statement => SESSION_SET.test(statement))) {
            violations.push({ rule: "session-set", line, text });
        }
        if (SESSION_SET_CONFIG.test(value)) {
            violations.push({ rule: "session-set", line, text });
        }
        if (SESSION_ADVISORY_LOCK.test(value)) {
            violations.push({ rule: "session-advisory-lock", line, text });
        }
        if (statements(value).some(statement => LISTEN.test(statement))) {
            violations.push({ rule: "listen", line, text });
        }
        if (statements(value).some(statement => PREPARE.test(statement))) {
            violations.push({ rule: "named-prepared-statement", line, text });
        }
        if (
            statements(value).some(
                statement => TEMPORARY_TABLE.test(statement) && !ON_COMMIT_DROP.test(statement)
            )
        ) {
            violations.push({ rule: "temporary-table", line, text });
        }
    }

    for (const match of code.matchAll(SEARCH_PATH_OPTION)) {
        violations.push({
            rule: "search-path-option",
            line: lineOf(code, match.index),
            text: "searchPath"
        });
    }

    // A node-postgres query config with a `name` is a named prepared statement.
    for (const match of code.matchAll(/\.query\s*\(\s*\{[^}]*\bname\s*:/g)) {
        violations.push({
            rule: "named-prepared-statement",
            line: lineOf(code, match.index),
            text: match[0].slice(0, 80)
        });
    }

    return violations;
};
