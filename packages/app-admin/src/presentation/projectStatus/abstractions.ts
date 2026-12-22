import { createAbstraction } from "@webiny/feature/admin";
import type { Banners } from "~/features/banners/abstractions.js";

export interface IProjectStatusScreenViewModel {
    state: "loginBlocked" | "shutDown";
    title: string;
    message: string;
}

export interface IProjectStatusBannerViewModel {
    variant: Banners.Variant;
    message: string;
}

export interface IProjectStatusViewModel {
    // Replaces the whole app, or `null` while the API refuses no request.
    screen: IProjectStatusScreenViewModel | null;
    // The license's status message, or `null` when it has none.
    banner: IProjectStatusBannerViewModel | null;
}

export interface IProjectStatusPresenter {
    readonly vm: IProjectStatusViewModel;
}

export const ProjectStatusPresenter = createAbstraction<IProjectStatusPresenter>(
    "Wcp/ProjectStatusPresenter"
);

export namespace ProjectStatusPresenter {
    export type Interface = IProjectStatusPresenter;
    export type ViewModel = IProjectStatusViewModel;
    export type Screen = IProjectStatusScreenViewModel;
    export type Banner = IProjectStatusBannerViewModel;
}
