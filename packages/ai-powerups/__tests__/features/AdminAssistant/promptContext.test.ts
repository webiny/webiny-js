import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { parsePromptContext } from "~/api/features/AdminAssistant/promptContext.js";

describe("parsePromptContext", () => {
    it("reads the ids the page editor's control sends", () => {
        const params = parsePromptContext({
            promptContext: {
                projectId: "velo",
                readerPersonaId: "riders",
                writerPersonaId: "friendly",
                additionalFileIds: ["f1", "f2"]
            }
        });

        expect(params).toEqual({
            projectId: "velo",
            readerPersonaId: "riders",
            writerPersonaId: "friendly",
            additionalFileIds: ["f1", "f2"],
            uploadedFiles: []
        });
    });

    it("reads the files uploaded into the chat, and drops malformed ones", () => {
        const notes = {
            key: "tmp/2026-12-10/0123456789abcdef/1/notes.txt",
            name: "notes.txt",
            type: "text/plain"
        };
        const params = parsePromptContext({
            promptContext: {
                uploadedFiles: [
                    notes,
                    { key: "tmp/x", name: "no-type.txt" },
                    { key: 5, name: "a.txt", type: "text/plain" },
                    "tmp/2026-12-10/0123456789abcdef/2/b.txt"
                ]
            }
        });

        expect(params?.uploadedFiles).toEqual([notes]);
    });

    it("keeps uploaded files within the attached files limit", () => {
        const uploadedFiles = Array.from({ length: 10 }, (_, i) => {
            return {
                key: `tmp/2026-12-10/0123456789abcdef/${i}/f.txt`,
                name: "f.txt",
                type: "text/plain"
            };
        });
        const additionalFileIds = ["a", "b", "c", "d", "e", "f", "g", "h"];

        const params = parsePromptContext({ promptContext: { additionalFileIds, uploadedFiles } });

        expect(params?.additionalFileIds).toHaveLength(8);
        expect(params?.uploadedFiles).toHaveLength(2);
    });

    it("is something when only an uploaded file is attached", () => {
        const notes = {
            key: "tmp/2026-12-10/0123456789abcdef/1/notes.txt",
            name: "notes.txt",
            type: "text/plain"
        };

        const params = parsePromptContext({ promptContext: { uploadedFiles: [notes] } });

        expect(params?.uploadedFiles).toEqual([notes]);
    });

    it("is nothing when no control chose anything", () => {
        expect(parsePromptContext(undefined)).toBeUndefined();
        expect(parsePromptContext({ promptContext: {} })).toBeUndefined();
        expect(parsePromptContext({ promptContext: "velo" })).toBeUndefined();
        expect(parsePromptContext({ other: { projectId: "velo" } })).toBeUndefined();
    });

    it("drops ids that are not strings and keeps at most ten files", () => {
        const files = Array.from({ length: 12 }, (_, index) => `f${index}`);
        const params = parsePromptContext({
            promptContext: { projectId: 7, additionalFileIds: [...files, 3] }
        });

        expect(params?.projectId).toBeNull();
        expect(params?.additionalFileIds).toEqual(files.slice(0, 10));
    });
});
