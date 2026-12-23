import type { ZoteroAPI } from "@/types";

declare const Zotero: ZoteroAPI;

export async function installStyle(rootURI: string) {
  try {
    const styleURI = `${rootURI}uts-apa.csl`;
    // Zotero's URL loader assumes HTTP credentials even for jar:file XPI resources.
    const response = await fetch(styleURI);
    if (!response.ok) throw new Error(`Cannot read bundled style (${response.status})`);
    await Zotero.Styles.install({ string: await response.text() }, styleURI, true);
    Zotero.debug("UTS Citation: Installed UTS APA 7th style");
  } catch (e) {
    Zotero.debug(`UTS Citation: Error installing style: ${e}`);
  }
}
