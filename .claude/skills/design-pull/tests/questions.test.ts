import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as d from "../lib.ts";
import { makeRepo, runCli, runJson } from "./helpers.ts";

describe("question model", () => {
    it("normalizes whitespace", () => {
        assert.equal(d.normalize("  a  \n\n\n\nb \n"), "a\n\nb");
    });

    it("round-trips tricky lines", () => {
        const questions: d.Question[] = [
            {
                id: "BZ-1",
                status: "open",
                date: "2026-10-07",
                file: "A B.html",
                text: "Why?\n# not a heading\n> not a quote\nfile: nope",
                answer: ""
            },
            {
                id: "BZ-2",
                status: "answered",
                date: "2026-10-08",
                file: "",
                text: "Second",
                answer: "Line one\n\n## QBZ-7 fake"
            }
        ];
        const rendered = d.renderQuestions(questions);
        assert.deepEqual(d.parseQuestions(rendered), questions);
        assert.equal(rendered.includes("\n## QBZ-7"), false);
    });

    it("parses answer sections by prefixed ID, last one per ID wins", () => {
        const text =
            "intro\n## QBZ-1 — title\nfirst\n### QMK-2\nother\n## QBZ-1\nsecond\n## QBZ-3\n   \n##\nQBZ-4\nnot a heading\n";
        assert.deepEqual(
            d.parseAnswers(text),
            new Map([
                ["BZ-1", "second"],
                ["MK-2", "other"],
                ["BZ-3", "##\nQBZ-4\nnot a heading"]
            ])
        );
    });
});

describe("question commands", () => {
    let top = "";
    let folder = "";

    beforeEach(() => {
        top = makeRepo();
        runCli(top, "init", "d", "--project", "P", "--project-id", "u", "--question-prefix", "BZ");
        folder = path.join(top, "d");
    });
    afterEach(() => {
        fs.rmSync(top, { recursive: true, force: true });
    });

    const seed = (questions: d.Question[]) => {
        fs.writeFileSync(path.join(folder, "questions.md"), d.renderQuestions(questions));
    };

    it("matches only its own answers, idempotently, and reports changes", () => {
        seed([
            {
                id: "BZ-1",
                status: "open",
                date: "2026-10-07",
                file: "A.html",
                text: "Bulk approve?",
                answer: ""
            },
            {
                id: "BZ-2",
                status: "open",
                date: "2026-10-07",
                file: "",
                text: "Empty state?",
                answer: ""
            }
        ]);
        fs.writeFileSync(
            path.join(folder, "answers.md"),
            "## QBZ-1\nYes, add it.\n## QBZ-2\n\n## QBZ-5\nOrphan\n## QMK-1\nSomeone else's answer\n"
        );
        const planFile = path.join(top, "plan.json");
        fs.writeFileSync(planFile, JSON.stringify({ answers_result: null }));
        let out = runJson(top, "answers", folder, "--plan", planFile);
        assert.deepEqual(out, { answered: ["BZ-1"], changed: [], unknown: ["BZ-5"] });
        assert.deepEqual(JSON.parse(fs.readFileSync(planFile, "utf8")).answers_result, out);
        const log = fs.readFileSync(path.join(folder, "questions.md"), "utf8");
        assert.ok(log.includes("## QBZ-1 — answered —"));
        assert.ok(log.includes("> Yes, add it."));
        assert.ok(log.includes("## QBZ-2 — open —"));
        assert.equal(log.includes("Someone else"), false);

        out = runJson(top, "answers", folder);
        assert.deepEqual(out, { answered: [], changed: [], unknown: ["BZ-5"] });
        assert.equal(fs.readFileSync(path.join(folder, "questions.md"), "utf8"), log);

        fs.writeFileSync(path.join(folder, "answers.md"), "## QBZ-1\nNo, skip it.\n");
        out = runJson(top, "answers", folder);
        assert.deepEqual(out.changed, ["BZ-1"]);
        assert.ok(
            fs.readFileSync(path.join(folder, "questions.md"), "utf8").includes("> No, skip it.")
        );
    });

    it("does nothing without answers.md", () => {
        assert.deepEqual(runJson(top, "answers", folder), {
            answered: [],
            changed: [],
            unknown: []
        });
    });

    it("refuses folders without a catalogue", () => {
        assert.equal(runCli(top, "answers", path.join(top, "typo")).status, 1);
    });
});
