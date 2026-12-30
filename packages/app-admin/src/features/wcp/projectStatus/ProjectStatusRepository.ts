import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { ProjectStatus } from "@webiny/wcp";
import { ProjectStatusRepository as Abstraction } from "./abstractions.js";

class ProjectStatusRepositoryImpl implements Abstraction.Interface {
    private refusal: ProjectStatus | null = null;

    constructor() {
        makeAutoObservable<ProjectStatusRepositoryImpl, "refusal">(this, {
            refusal: observableRef
        });
    }

    getRefusal(): ProjectStatus | null {
        return this.refusal;
    }

    saveRefusal(status: ProjectStatus): void {
        this.refusal = status;
    }
}

export const ProjectStatusRepository = Abstraction.createImplementation({
    implementation: ProjectStatusRepositoryImpl,
    dependencies: []
});
