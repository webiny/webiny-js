import { createAbstraction } from "@webiny/feature/admin";

export interface IWcpEnvironmentNotice {
    label: string;
    title: string;
    description: string;
    learnMoreUrl: string;
}

export interface IWcpEnvironmentNoticeViewModel {
    notice: IWcpEnvironmentNotice | null;
}

export interface IWcpEnvironmentNoticePresenter {
    readonly vm: IWcpEnvironmentNoticeViewModel;
}

export const WcpEnvironmentNoticePresenter = createAbstraction<IWcpEnvironmentNoticePresenter>(
    "Wcp/WcpEnvironmentNoticePresenter"
);

export namespace WcpEnvironmentNoticePresenter {
    export type Interface = IWcpEnvironmentNoticePresenter;
    export type ViewModel = IWcpEnvironmentNoticeViewModel;
    export type Notice = IWcpEnvironmentNotice;
}
