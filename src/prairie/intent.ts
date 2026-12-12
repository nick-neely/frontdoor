interface Door {
  open: () => void;
  preview: (distance: number) => void;
  release: () => void;
}

type Prepare = (box: HTMLElement, signal: AbortSignal) => Promise<Door>;

const loadDoor: Prepare = async (box, signal) => {
  const { mountDoor } = await import("./door.js");
  signal.throwIfAborted();
  return await mountDoor(box, signal);
};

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
  let loading = false;
  let enter = false;
  let hover: number | undefined;
  let drag: { id: number; start: number; distance: number } | undefined;

  function announce(message: string) {
    if (invitation) {
      invitation.textContent = message;
    }
    handle.setAttribute("aria-busy", String(enter));
  }

  function cancel() {
    if (enter) {
      enter = false;
      announce("Open the door");
    }
  }

  function open() {
    cancel();
    door?.open();
  }

  async function warm() {
    if (loading || door || signal.aborted) {
      return;
    }
    loading = true;
    try {
      const prepared = await prepare(box, signal);
      if (signal.aborted) {
        return;
      }
      door = prepared;
      if (enter) {
        open();
      } else if (drag) {
        door.preview(drag.distance);
      }
    } catch {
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
    enter = true;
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
      void warm();
      handle.setPointerCapture(event.pointerId);
      drag = { distance: 0, id: event.pointerId, start: event.clientX };
    },
    { signal }
  );
  handle.addEventListener(
    "pointermove",
    (event) => {
      if (drag?.id === event.pointerId) {
        drag.distance = event.clientX - drag.start;
        door?.preview(drag.distance);
      }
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
      drag = undefined;
      if (Math.abs(distance) < 8 || distance > box.clientWidth * 0.057) {
        activate();
      } else {
        door?.release();
      }
    },
    { signal }
  );
  handle.addEventListener(
    "lostpointercapture",
    () => {
      if (drag) {
        drag = undefined;
        door?.release();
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
