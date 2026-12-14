import { action } from "mobx";
import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { ListWorkflowUsersUseCase } from "~/admin/config/useCases/listWorkflowUsers/abstractions.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import { SEARCH_DEBOUNCE_MS } from "~/admin/editor/presentation/editor/constants.js";
import { USER_SEARCH_LIMIT } from "~/admin/editor/presentation/editor/constants.js";

/*
 * The user search of the Add dialogs (Reviewer exclusions, Force publish): the results of the last
 * search and whether it failed. The search starts now for an empty text and after the debounce
 * otherwise; an older answer is dropped. It is an action, so the timer's run changes the state the
 * way a call of the presenter does.
 */
export class WorkflowUserSearch {
    public results: WorkflowUserSummary[] = [];
    public failed = false;
    // Every search and dispose starts a new one; an older answer is dropped.
    private token = 0;
    private timer: ReturnType<typeof setTimeout> | null = null;

    constructor(private listWorkflowUsers: ListWorkflowUsersUseCase.Interface) {
        makeAutoObservable<WorkflowUserSearch, "listWorkflowUsers" | "token" | "timer">(this, {
            listWorkflowUsers: false,
            results: observableRef,
            token: false,
            timer: false
        });
    }

    search(text: string): void {
        this.cancelTimer();
        const run = action(async (): Promise<void> => {
            this.token += 1;
            const token = this.token;
            this.failed = false;
            let query: string | null = null;
            if (text !== "") {
                query = text;
            }
            const result = await this.listWorkflowUsers.execute({
                search: query,
                ids: null,
                teamIds: null,
                limit: USER_SEARCH_LIMIT
            });
            if (token !== this.token) {
                return;
            }
            if (result.isFail()) {
                // The next search retries (R325).
                this.failed = true;
                return;
            }
            this.results = result.value.users;
            this.failed = false;
        });
        if (text === "") {
            void run();
            return;
        }
        this.timer = setTimeout(() => {
            this.timer = null;
            void run();
        }, SEARCH_DEBOUNCE_MS);
    }

    reset(): void {
        this.token += 1;
        this.cancelTimer();
        this.results = [];
        this.failed = false;
    }

    private cancelTimer(): void {
        if (this.timer !== null) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }
}
