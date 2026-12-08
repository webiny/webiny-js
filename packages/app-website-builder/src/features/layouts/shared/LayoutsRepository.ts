import { makeAutoObservable } from "mobx";
import { observable } from "mobx";
import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { parseIdentifier } from "@webiny/utils/parseIdentifier.js";
import { WbPageStatus } from "~/constants.js";
import { LayoutNotFoundError } from "~/domain/Layout/errors.js";
import { type CreateLayoutData } from "./abstractions.js";
import { type Layout } from "./abstractions.js";
import { type LayoutSettings } from "./abstractions.js";
import { LayoutsGateway } from "./abstractions.js";
import { LayoutsRepository as RepositoryAbstraction } from "./abstractions.js";
import { type UpdateLayoutData } from "./abstractions.js";

const byTitle = (a: Layout, b: Layout) => {
    return (a.properties.title || "").localeCompare(b.properties.title || "");
};

const byVersionDesc = (a: Layout, b: Layout) => b.version - a.version;

type Return<T> = RepositoryAbstraction.Return<T>;

class LayoutsRepositoryImpl implements RepositoryAbstraction.Interface {
    public layouts: Layout[] = [];
    public loading = false;
    public settings: LayoutSettings | null = null;
    private revisions = observable.map<string, Layout[]>();

    constructor(private gateway: LayoutsGateway.Interface) {
        makeAutoObservable<LayoutsRepositoryImpl, "gateway" | "call">(
            this,
            { gateway: false, call: false },
            { autoBind: true }
        );
    }

    getLoadedRevisions(entryId: string) {
        return this.revisions.get(entryId) ?? [];
    }

    async list(): Return<Layout[]> {
        runInAction(() => {
            this.loading = true;
        });
        const result = await this.call(() => this.gateway.list());
        runInAction(() => {
            if (result.isOk()) {
                this.layouts = [...result.value].sort(byTitle);
            }
            this.loading = false;
        });
        return result;
    }

    async get(id: string): Return<Layout> {
        const result = await this.call(() => this.gateway.get(id));
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        if (!result.value) {
            return Result.fail(new LayoutNotFoundError(id));
        }
        return Result.ok(result.value);
    }

    async getRevisions(entryId: string): Return<Layout[]> {
        const result = await this.call(() => this.gateway.getRevisions(entryId));
        if (result.isOk()) {
            const revisions = result.value;
            runInAction(() => {
                this.revisions.set(entryId, [...revisions].sort(byVersionDesc));
            });
        }
        return result;
    }

    async getPageLayout(layoutId: string, language: string | null): Return<Layout> {
        const result = await this.call(() => this.gateway.getPageLayout(layoutId, language));
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        if (!result.value) {
            // No published layout renders the page.
            return Result.fail(new LayoutNotFoundError(layoutId));
        }
        return Result.ok(result.value);
    }

    getUsage(id: string) {
        return this.call(() => this.gateway.getUsage(id));
    }

    async getSettings(): Return<LayoutSettings> {
        const result = await this.call(() => this.gateway.getSettings());
        if (result.isOk()) {
            const settings = result.value;
            runInAction(() => {
                this.settings = settings;
            });
        }
        return result;
    }

    async create(data: CreateLayoutData): Return<Layout> {
        const result = await this.call(() => this.gateway.create(data));
        if (result.isOk()) {
            this.setLatest(result.value);
        }
        return result;
    }

    async update(id: string, data: UpdateLayoutData): Return<Layout> {
        const result = await this.call(() => this.gateway.update(id, data));
        if (result.isFail()) {
            return result;
        }

        const layout = result.value;
        runInAction(() => {
            this.layouts = this.layouts
                .map(item => (item.id === layout.id ? layout : item))
                .sort(byTitle);
            this.updateRevisions(layout.entryId, item => (item.id === layout.id ? layout : item));
        });
        return result;
    }

    async publish(id: string): Return<Layout> {
        const result = await this.call(() => this.gateway.publish(id));
        if (result.isFail()) {
            return result;
        }
        const published = result.value;

        // Only one revision of an entry is published, so the one published before it is now unpublished.
        const apply = (item: Layout): Layout => {
            if (item.id === published.id) {
                return published;
            }
            return {
                ...item,
                live: { version: published.version },
                status:
                    item.status === WbPageStatus.Published ? WbPageStatus.Unpublished : item.status
            };
        };

        runInAction(() => {
            this.layouts = this.layouts.map(item =>
                item.entryId === published.entryId ? apply(item) : item
            );
            this.updateRevisions(published.entryId, apply);
        });
        return result;
    }

    async unpublish(id: string): Return<Layout> {
        const result = await this.call(() => this.gateway.unpublish(id));
        if (result.isFail()) {
            return result;
        }
        const unpublished = result.value;

        const apply = (item: Layout): Layout => {
            return item.id === unpublished.id ? unpublished : { ...item, live: null };
        };

        runInAction(() => {
            this.layouts = this.layouts.map(item =>
                item.entryId === unpublished.entryId ? apply(item) : item
            );
            this.updateRevisions(unpublished.entryId, apply);
        });
        return result;
    }

    async createRevisionFrom(id: string): Return<Layout> {
        const result = await this.call(() => this.gateway.createRevisionFrom(id));
        if (result.isFail()) {
            return result;
        }
        const revision = result.value;

        runInAction(() => {
            this.setLatest(revision);
            const revisions = this.revisions.get(revision.entryId);
            if (revisions) {
                this.revisions.set(
                    revision.entryId,
                    [revision, ...revisions.filter(item => item.id !== revision.id)].sort(
                        byVersionDesc
                    )
                );
            }
        });
        return result;
    }

    async deleteRevision(id: string): Return<void> {
        const result = await this.call(() => this.gateway.deleteRevision(id));
        if (result.isFail()) {
            return result;
        }
        const entryId = parseIdentifier(id).id;

        runInAction(() => {
            const revisions = this.revisions.get(entryId);
            if (revisions) {
                this.revisions.set(
                    entryId,
                    revisions.filter(item => item.id !== id)
                );
            }
        });

        if (!this.layouts.some(item => item.entryId === entryId)) {
            return Result.ok();
        }

        // The entry's latest revision, and whether it's live, may have changed: reload it.
        const latest = await this.get(entryId);
        if (latest.isOk()) {
            this.setLatest(latest.value);
        } else if (latest.error.is("WebsiteBuilder/Layout/NotFound")) {
            // The entry's last revision was deleted, so the API deleted the entry.
            this.removeEntry(entryId);
        }
        // Any other failure leaves the layout listed as it was: the revision is deleted all the same.
        return Result.ok();
    }

    async delete(entryId: string): Return<void> {
        const result = await this.call(() => this.gateway.delete(entryId));
        if (result.isOk()) {
            this.removeEntry(entryId);
        }
        return result;
    }

    async duplicate(id: string): Return<Layout> {
        const result = await this.call(() => this.gateway.duplicate(id));
        if (result.isOk()) {
            this.setLatest(result.value);
        }
        return result;
    }

    async translate(id: string, language: string): Return<Layout> {
        const result = await this.call(() => this.gateway.translate(id, language));
        if (result.isOk()) {
            this.setLatest(result.value);
        }
        return result;
    }

    async setDefaultLayout(entryId: string | null): Return<LayoutSettings> {
        const result = await this.call(() => this.gateway.setDefaultLayout(entryId));
        if (result.isOk()) {
            const settings = result.value;
            runInAction(() => {
                this.settings = settings;
            });
        }
        return result;
    }

    // Runs a gateway call: its value, or what it threw as the failed `Result`.
    private async call<T>(run: () => Promise<T>): Promise<Result<T, DomainError>> {
        try {
            return Result.ok(await run());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }

    // Make a revision the listed (latest) revision of its entry.
    private setLatest(layout: Layout) {
        runInAction(() => {
            this.layouts = [
                ...this.layouts.filter(item => item.entryId !== layout.entryId),
                layout
            ].sort(byTitle);
        });
    }

    // Drop a deleted entry from the store. A source layout's language versions are deleted with it.
    private removeEntry(entryId: string) {
        runInAction(() => {
            const deleted = this.layouts.filter(
                item => item.entryId === entryId || item.properties.sourceLayout === entryId
            );
            const deletedIds = new Set([entryId, ...deleted.map(item => item.entryId)]);

            this.layouts = this.layouts.filter(item => !deletedIds.has(item.entryId));
            for (const id of deletedIds) {
                this.revisions.delete(id);
            }

            if (this.settings?.defaultLayout === entryId) {
                this.settings = { defaultLayout: null };
            }
        });
    }

    private updateRevisions(entryId: string, map: (item: Layout) => Layout) {
        const revisions = this.revisions.get(entryId);
        if (revisions) {
            this.revisions.set(entryId, revisions.map(map));
        }
    }
}

export const LayoutsRepository = RepositoryAbstraction.createImplementation({
    implementation: LayoutsRepositoryImpl,
    dependencies: [LayoutsGateway]
});
