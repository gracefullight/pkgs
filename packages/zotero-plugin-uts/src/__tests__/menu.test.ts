import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KEY_ID } from "@/constants";
import { addToWindow, registerMenus, removeFromWindow, unregisterMenus } from "@/core/menu";

describe("Zotero menus and keyboard shortcut", () => {
  let key: {
    id: string;
    setAttribute: ReturnType<typeof vi.fn>;
    addEventListener: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
  };
  let document: {
    getElementById: ReturnType<typeof vi.fn>;
    createXULElement: ReturnType<typeof vi.fn>;
  };
  let window: Window;
  let onCommand: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    key = { id: "", setAttribute: vi.fn(), addEventListener: vi.fn(), remove: vi.fn() };
    document = {
      getElementById: vi.fn((id: string) =>
        id === "mainKeyset" ? { appendChild: vi.fn() } : null,
      ),
      createXULElement: vi.fn(() => key),
    };
    window = { document, ZoteroPane: { getSelectedItems: () => ["local"] } } as unknown as Window;
    onCommand = vi.fn(async () => {});
    vi.stubGlobal("Zotero", {
      debug: vi.fn(),
      getMainWindows: () => [window],
      MenuManager: { registerMenu: vi.fn(({ menuID }) => menuID), unregisterMenu: vi.fn() },
    });
  });

  afterEach(() => {
    unregisterMenus();
    vi.unstubAllGlobals();
  });

  it("registers the shortcut in existing windows alongside native menus", () => {
    registerMenus(onCommand);
    expect(document.createXULElement).toHaveBeenCalledWith("key");
    expect(key.id).toBe(KEY_ID);
    expect(key.setAttribute).toHaveBeenCalledWith("modifiers", "accel,shift");
    expect(key.setAttribute).toHaveBeenCalledWith("key", "U");
    key.addEventListener.mock.calls[0][1]();
    expect(onCommand).toHaveBeenCalledWith(["local"]);
  });

  it("passes the invoking tab selection to both commands and releases menu IDs", () => {
    registerMenus(onCommand);
    const manager = globalThis.Zotero.MenuManager;
    const calls = vi.mocked(manager.registerMenu).mock.calls;
    expect(calls.map(([options]) => options.target)).toEqual([
      "main/library/item",
      "main/menubar/tools",
    ]);
    for (const [options] of calls) {
      options.menus[0].onCommand({}, { items: ["tab"] });
      expect(onCommand).toHaveBeenLastCalledWith(["tab"]);
    }
    unregisterMenus();
    expect(manager.unregisterMenu).toHaveBeenCalledTimes(2);
  });

  it("registers the shortcut in a newly opened window", () => {
    addToWindow(window, onCommand);
    expect(document.createXULElement).toHaveBeenCalledWith("key");
  });

  it("removes the shortcut from a closed window", () => {
    document.getElementById.mockImplementation((id: string) => (id === KEY_ID ? key : null));
    removeFromWindow(window);
    expect(key.remove).toHaveBeenCalledOnce();
  });

  it("removes shortcuts when the plugin shuts down", () => {
    document.getElementById.mockImplementation((id: string) => (id === KEY_ID ? key : null));
    unregisterMenus();
    expect(key.remove).toHaveBeenCalledOnce();
  });
});
