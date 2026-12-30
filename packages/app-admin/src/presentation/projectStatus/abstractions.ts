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
    screen: IProjectStatusScreenViewModel | null;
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
