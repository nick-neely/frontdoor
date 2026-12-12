interface Hinge {
  nudge: () => void;
  preview: (distance: number) => void;
  release: () => void;
}

type Door = Pick<Hinge, "preview" | "release"> & { open: () => void };
type Prepare = (
  box: HTMLElement,
  signal: AbortSignal,
  onHinge: (hinge: Hinge) => void
) => Promise<Door>;

const loadDoor: Prepare = async (box, signal, onHinge) => {
  const { mountDoor } = await import("./door.js");
  signal.throwIfAborted();
  return await mountDoor(box, signal, onHinge);
};

const dragThreshold = 8;

/**
 * Start the import only on interest, but remember a tap or drag made before
 * the code arrives. Escape, moving focus away and leaving Home cancel that
 * invitation. Neither an idle tab nor a scroll through the print opens it.
 */
export function connectDoor(
  box: HTMLElement,
  handle: HTMLButtonElement,
  prepare = loadDoor
) {
  const controller = new AbortController();
  const { signal } = controller;
  const invitation = handle.querySelector(".door-invitation");
  let door: Door | undefined;
  let hinge: Hinge | undefined;
  let loading = false;
  let enter = false;
  let hover: number | undefined;
  let drag:
    | {
        id: number;
        moved: boolean;
        start: number;
        y: number;
        distance?: number;
      }
    | undefined;

  function announce(message: string) {
    if (invitation) {
      invitation.textContent = message;
    }
    handle.setAttribute("aria-busy", String(enter));
  }

  function cancel() {
    if (enter) {
      enter = false;
      hinge?.release();
      announce("Open the door");
    }
  }

  function open() {
    cancel();
    door?.open();
  }

  function onHinge(ready: Hinge) {
    if (signal.aborted || door) {
      return;
    }
    hinge = ready;
    if (enter) {
      hinge.nudge();
    } else if (drag?.distance !== undefined) {
      hinge.preview(drag.distance);
    }
  }

  async function warm() {
    if (loading || door || signal.aborted) {
      return;
    }
    loading = true;
    try {
      const prepared = await prepare(box, signal, onHinge);
      if (signal.aborted) {
        return;
      }
      hinge = undefined;
      door = prepared;
      if (enter) {
        open();
      } else if (drag?.distance !== undefined) {
        door.preview(drag.distance);
      }
    } catch {
      hinge?.release();
      hinge = undefined;
      if (enter && !signal.aborted) {
        enter = false;
        announce("Try the door again");
      }
    } finally {
      loading = false;
    }
  }

  function activate() {
    if (door) {
      open();
      return;
    }
    if (enter) {
      return;
    }
    enter = true;
    hinge?.nudge();
    announce("Opening…");
    void warm();
  }

  function stopHover() {
    window.clearTimeout(hover);
  }

  handle.addEventListener(
    "pointerenter",
    (event) => {
      if (event.pointerType === "mouse") {
        hover = window.setTimeout(() => {
          void warm();
        }, 160);
      }
    },
    { signal }
  );
  handle.addEventListener("pointerleave", stopHover, { signal });
  handle.addEventListener(
    "focus",
    () => {
      void warm();
    },
    { signal }
  );
  handle.addEventListener("blur", cancel, { signal });
  handle.addEventListener(
    "pointerdown",
    (event) => {
      if (!event.isPrimary || event.button !== 0) {
        return;
      }
      cancel();
      if (event.pointerType !== "touch") {
        void warm();
      }
      handle.setPointerCapture(event.pointerId);
      drag = {
        id: event.pointerId,
        moved: false,
        start: event.clientX,
        y: event.clientY,
      };
    },
    { signal }
  );
  handle.addEventListener(
    "pointermove",
    (event) => {
      if (drag?.id !== event.pointerId) {
        return;
      }
      const distance = event.clientX - drag.start;
      const vertical = Math.abs(event.clientY - drag.y);
      drag.moved ||= Math.max(Math.abs(distance), vertical) >= dragThreshold;
      if (event.pointerType === "touch" && drag.distance === undefined) {
        if (!drag.moved) {
          return;
        }
        if (vertical > Math.abs(distance)) {
          drag = undefined;
          return;
        }
        void warm();
      }
      if (distance === 0 && drag.distance === undefined) {
        return;
      }
      drag.distance = distance;
      (door ?? hinge)?.preview(distance);
    },
    { signal }
  );
  handle.addEventListener(
    "pointerup",
    (event) => {
      if (drag?.id !== event.pointerId) {
        return;
      }
      const distance = event.clientX - drag.start;
      const tap =
        !drag.moved &&
        Math.max(Math.abs(distance), Math.abs(event.clientY - drag.y)) <
          dragThreshold;
      const previewed = drag.distance !== undefined;
      drag = undefined;
      if (tap || distance > box.clientWidth * 0.057) {
        activate();
      } else if (previewed) {
        (door ?? hinge)?.release();
      }
    },
    { signal }
  );
  handle.addEventListener(
    "lostpointercapture",
    (event) => {
      if (drag?.id === event.pointerId) {
        drag = undefined;
        (door ?? hinge)?.release();
      }
    },
    { signal }
  );
  handle.addEventListener(
    "click",
    (event) => {
      if (event.detail === 0) {
        activate();
      }
    },
    { signal }
  );
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") {
        cancel();
      }
    },
    { signal }
  );

  return () => {
    stopHover();
    controller.abort();
  };
}
