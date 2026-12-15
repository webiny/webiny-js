import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { MAX_SLUG_LENGTH } from "~/shared/menuSlug.js";
import { MIN_SLUG_LENGTH } from "~/shared/menuSlug.js";
import { SLUG_PATTERN } from "~/shared/menuSlug.js";
import { MenuSlug } from "~/admin/domain/MenuSlug.js";
import type { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import type { IdentifierState } from "./IdentifierState.js";

const CHECK_DEBOUNCE_MS = 300;
const SLUG_REGEX = new RegExp(SLUG_PATTERN);

/** No check answer yet for the current value. */
interface CheckPending {
    kind: "pending";
}

type CheckState = IdentifierState | CheckPending;

const isValidSlug = (value: string): boolean => {
    return (
        value.length >= MIN_SLUG_LENGTH && value.length <= MAX_SLUG_LENGTH && SLUG_REGEX.test(value)
    );
};

/**
 * Checks a menu identifier as the user types: a 300 ms debounce, one request per settled
 * value, an older answer dropped. Also follows a title as a slug until the value is edited.
 */
export class IdentifierCheck {
    value = "";
    edited = false;
    private current: string | null = null;
    private groupId: string | null = null;
    private checkState: CheckState = { kind: "pending" };
    private timer: ReturnType<typeof setTimeout> | null = null;
    /** Bumped on every change, reset and dispose: an older response is ignored. */
    private sequence = 0;
    /** A disposed check issues no request until the next reset. */
    private disposed = false;

    constructor(private readonly checkMenuSlug: CheckMenuSlugUseCase.Interface) {
        makeAutoObservable<IdentifierCheck, "checkMenuSlug" | "timer" | "sequence" | "disposed">(
            this,
            {
                checkMenuSlug: false,
                timer: false,
                sequence: false,
                disposed: false
            }
        );
    }

    get state(): IdentifierState {
        if (!this.value) {
            return { kind: "missing" };
        }
        if (!isValidSlug(this.value)) {
            return { kind: "invalid" };
        }
        if (this.value === this.current) {
            return { kind: "current" };
        }
        return this.checkState.kind === "pending" ? { kind: "checking" } : this.checkState;
    }

    get available(): boolean {
        return this.state.kind === "available";
    }

    /** `current` is the group's own identifier; `groupId` goes to every check until the next reset. */
    reset(value: string, current: string | null, groupId: string | null): void {
        this.disposed = false;
        this.edited = false;
        this.current = current;
        this.groupId = groupId;
        this.change(value);
    }

    set(value: string): void {
        if (this.disposed) {
            return;
        }
        this.edited = true;
        this.change(value);
    }

    /** Follows the title as a slug, until `set` was called. */
    followTitle(title: string): void {
        if (!this.edited) {
            const slug = MenuSlug.fromTitle(title);
            this.change(slug);
        }
    }

    /** Checks the current value at once, e.g. after a write answered `SlugTaken`. */
    recheck(): void {
        if (this.disposed) {
            return;
        }
        this.clearTimer();
        this.checkState = { kind: "pending" };
        const sequence = ++this.sequence;
        if (!isValidSlug(this.value) || this.value === this.current) {
            return;
        }
        void this.runCheck(this.value, sequence);
    }

    dispose(): void {
        this.disposed = true;
        this.clearTimer();
        this.sequence++;
    }

    /** A disposed check changes nothing; `reset` makes it live first. */
    private change(value: string): void {
        if (this.disposed) {
            return;
        }
        this.value = value;
        this.clearTimer();
        this.checkState = { kind: "pending" };
        const sequence = ++this.sequence;
        if (!isValidSlug(value) || value === this.current) {
            return;
        }
        this.timer = setTimeout(() => {
            this.timer = null;
            void this.runCheck(value, sequence);
        }, CHECK_DEBOUNCE_MS);
    }

    private async runCheck(slug: string, sequence: number): Promise<void> {
        let result: Awaited<CheckMenuSlugUseCase.Return>;
        if (this.groupId) {
            result = await this.checkMenuSlug.execute(slug, this.groupId);
        } else {
            result = await this.checkMenuSlug.execute(slug);
        }
        let next: CheckState;
        if (result.isFail()) {
            next = { kind: "error", message: result.error.message };
        } else {
            const check = result.value;
            if (check.available) {
                next = { kind: "available" };
            } else {
                next = { kind: "taken", takenByTitle: check.takenByTitle ?? slug };
            }
        }
        if (sequence !== this.sequence) {
            return;
        }
        runInAction(() => {
            this.checkState = next;
        });
    }

    private clearTimer(): void {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }
}
