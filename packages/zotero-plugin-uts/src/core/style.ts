import type { ZoteroAPI } from "@/types";

declare const Zotero: ZoteroAPI;

export async function installStyle(rootURI: string) {
  try {
    const styleURI = `${rootURI}uts-apa.csl`;
    await Zotero.Styles.install({ url: styleURI }, styleURI, true);
    Zotero.debug("UTS Citation: Installed UTS APA 7th style");
  } catch (e) {
    Zotero.debug(`UTS Citation: Error installing style: ${e}`);
  }
}
