// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";

import { connectDoor } from "./intent.ts";

function harness() {
  const box = document.createElement("div");
  const handle = document.createElement("button");
  const label = document.createElement("span");
  label.className = "door-invitation";
  label.textContent = "Open the door";
  handle.append(label);
  box.append(handle);
  document.body.append(box);

  const controls = {
    open: vi.fn<() => void>(),
    preview: vi.fn<(distance: number) => void>(),
    release: vi.fn<() => void>(),
  };
  const prepare = vi
    .fn<(scene: HTMLElement, signal: AbortSignal) => Promise<typeof controls>>()
    .mockResolvedValue(controls);
  const disconnect = connectDoor(box, handle, prepare);
  return { controls, disconnect, handle, label, prepare };
}

describe("the front door", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("leaves the print alone until someone reaches for it", async () => {
    const { controls, disconnect, handle, prepare } = harness();
    expect(prepare).not.toHaveBeenCalled();
    handle.focus();
    expect(prepare).toHaveBeenCalledOnce();
    await Promise.resolve();
    expect(controls.open).not.toHaveBeenCalled();
    handle.click();
    expect(controls.open).toHaveBeenCalledOnce();
    disconnect();
  });

  it("remembers a cold tap without opening twice", async () => {
    const { controls, disconnect, handle, label, prepare } = harness();
    handle.click();
    handle.click();
    expect(prepare).toHaveBeenCalledOnce();
    expect(handle.getAttribute("aria-busy")).toBe("true");
    await Promise.resolve();
    expect(controls.open).toHaveBeenCalledOnce();
    expect(label.textContent).toBe("Open the door");
    expect(handle.getAttribute("aria-busy")).toBe("false");
    disconnect();
  });

  it("lets Escape cancel an opening while the model is on its way", async () => {
    const { controls, disconnect, handle } = harness();
    handle.click();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await Promise.resolve();
    expect(controls.open).not.toHaveBeenCalled();
    handle.click();
    expect(controls.open).toHaveBeenCalledOnce();
    disconnect();
  });

  it("respects a change of focus while loading", async () => {
    const { controls, disconnect, handle } = harness();
    handle.focus();
    handle.click();
    handle.blur();
    await Promise.resolve();
    expect(controls.open).not.toHaveBeenCalled();
    disconnect();
  });

  it("aborts the scene and ignores a late import after navigation", async () => {
    const { controls, disconnect, handle, prepare } = harness();
    handle.click();
    const [[, signal]] = prepare.mock.calls;
    disconnect();
    expect(signal.aborted).toBeTruthy();
    await Promise.resolve();
    handle.click();
    expect(controls.open).not.toHaveBeenCalled();
    expect(prepare).toHaveBeenCalledOnce();
  });

  it("allows another attempt after a broken download", async () => {
    const { controls, disconnect, handle, label, prepare } = harness();
    prepare
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValueOnce(controls);
    handle.click();
    await Promise.resolve();
    expect(label.textContent).toBe("Try the door again");
    handle.click();
    await Promise.resolve();
    expect(controls.open).toHaveBeenCalledOnce();
    disconnect();
  });
});
