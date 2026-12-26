import { Result } from "@webiny/feature/api";
import { ReviewTargetEditorError } from "~/api/domain/review/errors.js";
import { WorkflowBypassService } from "~/api/features/bypass/WorkflowBypassService/index.js";
import { ReviewTargetEditor } from "~/api/features/review/ReviewTargetEditor/index.js";
import { ARTICLE_MODEL } from "./fixtures.js";

export type FakeEditorFault = "none" | "fail" | "throw";

export interface FakeEditorUpdateCall extends ReviewTargetEditor.UpdateParams {
    bypassActiveAtStart: boolean;
    bypassActiveAfterAwait: boolean;
    finished: boolean;
}

export interface FakeEditorState {
    content: ReviewTargetEditor.Content;
    readCalls: ReviewTargetEditor.ReadParams[];
    updateCalls: FakeEditorUpdateCall[];
    readFault: FakeEditorFault;
    updateFault: FakeEditorFault;
    faultMessage: string;
    gate: Promise<void> | null;
    onUpdateStarted: (() => void) | null;
}

export const createFakeEditorContent = (): ReviewTargetEditor.Content => {
    return {
        title: "Article article-1",
        fields: [
            { path: "title", label: "Title", type: "text", value: "Hello", writable: true },
            { path: "body", label: "Body", type: "long-text", value: "Body text", writable: true },
            {
                path: "author",
                label: "Author",
                type: "ref",
                value: { id: "author-1" },
                writable: false
            }
        ]
    };
};

export const fakeEditor: FakeEditorState = {
    content: createFakeEditorContent(),
    readCalls: [],
    updateCalls: [],
    readFault: "none",
    updateFault: "none",
    faultMessage: 'The value of "title" is not valid.',
    gate: null,
    onUpdateStarted: null
};

export const resetFakeEditor = (): void => {
    fakeEditor.content = createFakeEditorContent();
    fakeEditor.readCalls.length = 0;
    fakeEditor.updateCalls.length = 0;
    fakeEditor.readFault = "none";
    fakeEditor.updateFault = "none";
    fakeEditor.faultMessage = 'The value of "title" is not valid.';
    fakeEditor.gate = null;
    fakeEditor.onUpdateStarted = null;
};

export interface HeldUpdate {
    started: Promise<void>;
    release(): void;
}

export const holdFakeEditorUpdate = (): HeldUpdate => {
    let release: () => void = () => undefined;
    let markStarted: () => void = () => undefined;
    fakeEditor.gate = new Promise<void>(resolve => {
        release = resolve;
    });
    const started = new Promise<void>(resolve => {
        markStarted = resolve;
    });
    fakeEditor.onUpdateStarted = markStarted;
    return { started, release };
};

class FakeReviewTargetEditorImpl implements ReviewTargetEditor.Interface {
    public constructor(private bypass: WorkflowBypassService.Interface) {}

    public canEdit(model: string): boolean {
        return model === ARTICLE_MODEL;
    }

    public async read(
        params: ReviewTargetEditor.ReadParams
    ): Promise<Result<ReviewTargetEditor.Content, ReviewTargetEditorError>> {
        fakeEditor.readCalls.push(params);
        if (fakeEditor.readFault === "throw") {
            throw new Error("Storage threw.");
        }
        if (fakeEditor.readFault === "fail") {
            return Result.fail(new ReviewTargetEditorError(fakeEditor.faultMessage));
        }
        return Result.ok(structuredClone(fakeEditor.content));
    }

    public async update(
        params: ReviewTargetEditor.UpdateParams
    ): Promise<Result<ReviewTargetEditor.UpdateResult, ReviewTargetEditorError>> {
        const call: FakeEditorUpdateCall = {
            ...params,
            bypassActiveAtStart: this.bypass.isActive(),
            bypassActiveAfterAwait: false,
            finished: false
        };
        fakeEditor.updateCalls.push(call);
        fakeEditor.onUpdateStarted?.();
        await (fakeEditor.gate ?? Promise.resolve());
        call.bypassActiveAfterAwait = this.bypass.isActive();
        call.finished = true;

        if (fakeEditor.updateFault === "throw") {
            throw new Error("Storage threw.");
        }
        if (fakeEditor.updateFault === "fail") {
            return Result.fail(new ReviewTargetEditorError(fakeEditor.faultMessage));
        }
        const paths = Object.keys(params.values);
        for (const path of paths) {
            const field = fakeEditor.content.fields.find(item => item.path === path);
            if (!field || !field.writable) {
                return Result.fail(
                    new ReviewTargetEditorError(`The field "${path}" cannot be written.`)
                );
            }
        }
        for (const path of paths) {
            const field = fakeEditor.content.fields.find(item => item.path === path);
            if (field) {
                field.value = params.values[path];
            }
        }
        return Result.ok({ applied: paths });
    }
}

export const FakeReviewTargetEditor = ReviewTargetEditor.createImplementation({
    implementation: FakeReviewTargetEditorImpl,
    dependencies: [WorkflowBypassService]
});
