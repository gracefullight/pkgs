import { KEY_ID, MENU_ID, MENU_LABEL, PLUGIN_ID, TOOLS_MENU_ID } from "@/constants";
import { pluginState } from "@/core/plugin-state";
import type { XULDocument, ZoteroAPI, ZoteroPane } from "@/types";

declare const Zotero: ZoteroAPI;

type Command = (items?: unknown[]) => Promise<void>;
const registrations: string[] = [];

export function registerMenus(onCommand: Command): void {
  const manager = Zotero.MenuManager;
  if (manager) {
    for (const [menuID, target] of [
      [MENU_ID, "main/library/item"],
      [TOOLS_MENU_ID, "main/menubar/tools"],
    ]) {
      const id = manager.registerMenu({
        menuID,
        pluginID: PLUGIN_ID,
        target,
        menus: [
          {
            menuType: "menuitem",
            icon: pluginState.rootURI ? `${pluginState.rootURI}icon.svg` : undefined,
            onShowing: (_, { menuElem }) => menuElem.setAttribute("label", MENU_LABEL),
            onCommand: (_, { items }) => onCommand(items),
          },
        ],
      });
      if (id) registrations.push(id);
    }
  }
  for (const win of Zotero.getMainWindows()) {
    addToWindow(win, onCommand);
  }
}

export function unregisterMenus(): void {
  for (const id of registrations.splice(0)) {
    Zotero.MenuManager?.unregisterMenu(id);
  }
  for (const win of Zotero.getMainWindows()) {
    removeFromWindow(win);
  }
}

function addMenusToWindow(window: Window, onCommand: () => Promise<void>): void {
  const document = window.document as XULDocument;

  // Keyboard shortcut must be added BEFORE menu items that reference it
  addKeyboardShortcut(document, onCommand);
  addContextMenu(document, onCommand);
  addToolsMenu(document, onCommand);
}

function removeMenusFromWindow(window: Window): void {
  const document = window.document;

  document.getElementById(MENU_ID)?.remove();
  document.getElementById(TOOLS_MENU_ID)?.remove();

  const keyElement = document.getElementById(KEY_ID);
  if (keyElement) {
    keyElement.remove();
  }
}

function addContextMenu(document: XULDocument, onCommand: () => Promise<void>): void {
  const itemMenu = document.getElementById("zotero-itemmenu");
  if (!itemMenu) return;

  document.getElementById(MENU_ID)?.remove();

  const menuItem = createMenuItem(document);
  menuItem.id = MENU_ID;
  menuItem.addEventListener("command", onCommand);
  itemMenu.appendChild(menuItem);
}

function addToolsMenu(document: XULDocument, onCommand: () => Promise<void>): void {
  const toolsMenu = document.getElementById("menu_ToolsPopup");
  if (!toolsMenu) return;

  document.getElementById(TOOLS_MENU_ID)?.remove();

  const menuItem = createMenuItem(document);
  menuItem.id = TOOLS_MENU_ID;
  menuItem.setAttribute("key", KEY_ID);
  menuItem.addEventListener("command", onCommand);
  toolsMenu.appendChild(menuItem);
}

function addKeyboardShortcut(document: XULDocument, onCommand: () => Promise<void>): void {
  const keyset =
    document.getElementById("mainKeyset") ??
    document.querySelector("keyset") ??
    document.documentElement;

  document.getElementById(KEY_ID)?.remove();

  const key = document.createXULElement
    ? document.createXULElement("key")
    : document.createElement("key");

  key.id = KEY_ID;
  key.setAttribute("modifiers", "accel,shift");
  key.setAttribute("key", "U");
  key.setAttribute("oncommand", "void(0);");
  key.addEventListener("command", onCommand);
  keyset.appendChild(key);
}

function createMenuItem(document: XULDocument): Element {
  const menuItem = document.createXULElement
    ? document.createXULElement("menuitem")
    : document.createElement("menuitem");

  menuItem.setAttribute("label", MENU_LABEL);
  menuItem.setAttribute("class", "menuitem-iconic");

  const iconPath = pluginState.rootURI;
  if (iconPath) {
    menuItem.setAttribute("image", `${iconPath}icon.svg`);
  }

  return menuItem;
}

export function addToWindow(window: Window, command: Command): void {
  const onCommand = () => {
    const pane = (window as Window & { ZoteroPane?: ZoteroPane }).ZoteroPane;
    return command(pane?.getSelectedItems() ?? []);
  };
  if (Zotero.MenuManager) {
    addKeyboardShortcut(window.document as XULDocument, onCommand);
  } else {
    addMenusToWindow(window, onCommand);
  }
}

export function removeFromWindow(window: Window): void {
  if (Zotero.MenuManager) {
    window.document.getElementById(KEY_ID)?.remove();
  } else {
    removeMenusFromWindow(window);
  }
}
