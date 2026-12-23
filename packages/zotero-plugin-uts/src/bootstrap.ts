import * as ZoteroPluginUTS from "@/index";
import type { PluginContext, ZoteroAPI } from "@/types";

declare const Zotero: ZoteroAPI;

// biome-ignore lint/suspicious/noShadowRestrictedNames: Zotero plugin bootstrap requires globalThis assignments
declare const globalThis: {
  install: () => void;
  startup: (context: PluginContext) => Promise<void>;
  onMainWindowLoad: (params: { window: Window }) => void;
  onMainWindowUnload: (params: { window: Window }) => void;
  shutdown: () => void;
  uninstall: () => void;
};

function log(msg: string): void {
  Zotero.debug(`UTS Citation: ${msg}`);
}

globalThis.install = () => {
  log("Installed");
};

globalThis.startup = async (context: PluginContext) => {
  log("Starting");
  (Zotero as unknown as Record<string, unknown>).ZoteroPluginUTS = ZoteroPluginUTS;
  await ZoteroPluginUTS.startup(context);
};

globalThis.onMainWindowLoad = ({ window }) => ZoteroPluginUTS.onWindowLoad(window);
globalThis.onMainWindowUnload = ({ window }) => ZoteroPluginUTS.onWindowUnload(window);

globalThis.shutdown = () => {
  ZoteroPluginUTS.shutdown();
  delete (Zotero as unknown as Record<string, unknown>).ZoteroPluginUTS;
};

globalThis.uninstall = () => {
  log("Uninstalled");
};
