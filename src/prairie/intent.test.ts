// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";

import { connectDoor } from "./intent.ts";

function harness() {
  const box = document.createElement("div");
  const handle = document.createElement("button");
  Object.defineProperty(handle, "setPointerCapture", {
    value: vi.fn<(id: number) => void>(),
  });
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
  const hinge = { ...controls, nudge: vi.fn<() => void>() };
  const prepare = vi
    .fn<
      (
        scene: HTMLElement,
        signal: AbortSignal,
        ready: (partial: typeof hinge) => void
      ) => Promise<typeof controls>
    >()
    .mockResolvedValue(controls);
  const disconnect = connectDoor(box, handle, prepare);
  return { controls, disconnect, handle, hinge, label, prepare };
}

describe("the front door", () => {
  const finger = {
    clientX: 170,
    clientY: 330,
    isPrimary: true,
    pointerId: 1,
    pointerType: "touch",
  };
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

  it("does not download the island for a vertical swipe across the print", () => {
    const { disconnect, handle, prepare } = harness();
    handle.dispatchEvent(new PointerEvent("pointerdown", finger));
    handle.dispatchEvent(
      new PointerEvent("pointermove", { ...finger, clientX: 179, clientY: 248 })
    );
    handle.dispatchEvent(new PointerEvent("lostpointercapture", finger));
    expect(prepare).not.toHaveBeenCalled();
    disconnect();
  });

  it("starts preparing on a horizontal swipe and restores the pose at zero", async () => {
    const { controls, disconnect, handle, prepare } = harness();
    handle.dispatchEvent(new PointerEvent("pointerdown", finger));
    handle.dispatchEvent(
      new PointerEvent("pointermove", { ...finger, clientX: 215 })
    );
    expect(prepare).toHaveBeenCalledOnce();
    await Promise.resolve();
    handle.dispatchEvent(new PointerEvent("pointermove", finger));
    handle.dispatchEvent(
      new PointerEvent("pointermove", { ...finger, clientX: 167, clientY: 341 })
    );
    expect(controls.preview.mock.calls).toStrictEqual([[45], [0], [-3]]);
    handle.dispatchEvent(new PointerEvent("lostpointercapture", finger));
    expect(controls.release).toHaveBeenCalledOnce();
    expect(controls.open).not.toHaveBeenCalled();
    disconnect();
  });

  it.each(["before", "after"])(
    "a new grip cancels a tap when loading finishes %s release",
    async (when) => {
      const { controls, disconnect, handle, hinge, prepare } = harness();
      handle.click();
      prepare.mock.calls[0][2](hinge);
      handle.dispatchEvent(new PointerEvent("pointerdown", finger));
      const pull = { ...finger, clientX: 80 };
      handle.dispatchEvent(new PointerEvent("pointermove", pull));
      if (when === "before") {
        await Promise.resolve();
      }
      expect(hinge.preview).toHaveBeenLastCalledWith(-90);
      handle.dispatchEvent(new PointerEvent("pointerup", pull));
      await Promise.resolve();
      expect(controls.open).not.toHaveBeenCalled();
      expect(handle.getAttribute("aria-busy")).toBe("false");
      disconnect();
    }
  );

  it("lets an interrupted swing settle while a new grip stays still", async () => {
    const { controls, disconnect, handle, hinge, prepare } = harness();
    handle.click();
    prepare.mock.calls[0][2](hinge);
    handle.dispatchEvent(new PointerEvent("pointerdown", finger));
    await Promise.resolve();
    expect(hinge.release).toHaveBeenCalledOnce();
    expect(controls.preview).not.toHaveBeenCalled();
    expect(controls.open).not.toHaveBeenCalled();
    disconnect();
  });

  it.each(["touch", "mouse"])(
    "does not turn a %s drag back to its origin into another tap",
    async (pointerType) => {
      const { controls, disconnect, handle, hinge, prepare } = harness();
      const grip = { ...finger, pointerType };
      handle.click();
      prepare.mock.calls[0][2](hinge);
      handle.dispatchEvent(new PointerEvent("pointerdown", grip));
      handle.dispatchEvent(
        new PointerEvent("pointermove", { ...grip, clientX: 80 })
      );
      handle.dispatchEvent(new PointerEvent("pointermove", grip));
      handle.dispatchEvent(new PointerEvent("pointerup", grip));
      await Promise.resolve();
      expect(hinge.preview).toHaveBeenLastCalledWith(0);
      expect(hinge.nudge).toHaveBeenCalledOnce();
      expect(controls.open).not.toHaveBeenCalled();
      disconnect();
    }
  );

  it("leaves the returning hinge alone during a vertical mouse move", async () => {
    const { controls, disconnect, handle, hinge, prepare } = harness();
    const mouse = { ...finger, pointerType: "mouse" };
    const below = { ...mouse, clientY: mouse.clientY + 15 };
    handle.click();
    prepare.mock.calls[0][2](hinge);
    handle.dispatchEvent(new PointerEvent("pointerdown", mouse));
    handle.dispatchEvent(new PointerEvent("pointermove", below));
    await Promise.resolve();
    expect(hinge.preview).not.toHaveBeenCalled();
    handle.dispatchEvent(new PointerEvent("pointerup", below));
    expect(controls.open).not.toHaveBeenCalled();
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

  it("responds to a tap with the hinge while the island is still loading", async () => {
    const { controls, disconnect, handle, hinge, prepare } = harness();
    handle.click();
    prepare.mock.calls[0][2](hinge);
    expect(hinge.nudge).toHaveBeenCalledOnce();
    expect(controls.open).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(controls.open).toHaveBeenCalledOnce();
    expect(hinge.release).not.toHaveBeenCalled();
    disconnect();
  });

  it("settles the hinge on Escape without a late entry", async () => {
    const { controls, disconnect, handle, hinge, prepare } = harness();
    handle.focus();
    prepare.mock.calls[0][2](hinge);
    expect(hinge.nudge).not.toHaveBeenCalled();
    handle.click();
    expect(hinge.nudge).toHaveBeenCalledOnce();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await Promise.resolve();
    expect(hinge.release).toHaveBeenCalledOnce();
    expect(controls.open).not.toHaveBeenCalled();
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
