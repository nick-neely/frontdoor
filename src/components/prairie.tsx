import { useEffect, useRef } from "react";

import { connectDoor } from "@/prairie/intent.ts";
import smallField from "@/prairie/iowa-small.webp";
import field from "@/prairie/iowa.webp";
import smallThreshold from "@/prairie/threshold-small.webp";
import threshold from "@/prairie/threshold.webp";

function TravelControls() {
  return (
    <dialog id="travel" aria-label="Explore the prairie beyond the door">
      <button type="button" id="back">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M4 12h16M11 5l-7 7 7 7" />
        </svg>
        Back outside
      </button>
      <div id="hud" hidden>
        <div id="notice" aria-hidden="true" hidden>
          <span id="noteText" />
        </div>
        <div id="tools">
          <button type="button" id="overview" hidden>
            Overview
          </button>
          <button type="button" id="freeze" aria-label="Pause animation">
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M8 5V19M16 5V19" />
            </svg>
          </button>
          <button
            type="button"
            id="listen"
            aria-pressed="false"
            title="Toggle sound"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="m3 9 5 0 5-4v14l-5-4H3zM16 9q3 3 0 6" />
              <path d="M19 5q6 7 0 14" />
            </svg>
            <span>Sound off</span>
          </button>
        </div>
        <div id="line">
          <span id="message" aria-live="polite">
            The fireflies keep the railway lit.
          </span>
          <span id="verbs">
            <button type="button" id="focus" hidden>
              Look closer
            </button>
            <button
              type="button"
              id="gust"
              title="Blow out lamps ahead of the train (G)"
            >
              <svg viewBox="0 0 26 22" aria-hidden="true">
                <path d="M2 8h12a3 3 0 1 0-3-3M6 12h15a3 3 0 1 0-3-3M2 16h10a2.5 2.5 0 1 1-2.5 2.5" />
              </svg>
              Send a gust
            </button>
            <button
              type="button"
              id="step"
              title="Advance the fireflies and train"
              hidden
            >
              Step ahead
            </button>
          </span>
        </div>
        <fieldset id="actions" aria-label="Explore the island">
          <button type="button" data-place="5" title="Follow a firefly (F)">
            Fireflies
          </button>
          <button type="button" data-place="1" title="Stir the fields (1)">
            Windmill
          </button>
          <button type="button" data-place="2" title="Lift the roof (2)">
            Farmhouse
          </button>
          <button type="button" data-place="3" title="Open the dome (3)">
            Observatory
          </button>
          <button type="button" data-place="4" title="Follow the railway (4)">
            Train
          </button>
        </fieldset>
      </div>
      <div id="journey" hidden>
        <button type="button" className="turn" id="prev" aria-label="Look left">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M15 4 7 12l8 8" />
          </svg>
        </button>
        <span aria-live="polite" id="caption">
          Drag to look around
        </span>
        <button
          type="button"
          className="turn"
          id="next"
          aria-label="Look right"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="m9 4 8 8-8 8" />
          </svg>
        </button>
      </div>
    </dialog>
  );
}

/**
 * Both parts of the print are ordinary images, even before hydration. Keep
 * the button and controls in the document so the renderer owns no markup.
 */
export function Prairie() {
  const box = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const disconnect =
      box.current && handle.current
        ? connectDoor(box.current, handle.current)
        : null;
    return () => disconnect?.();
  }, []);

  return (
    <div id="box" ref={box}>
      <div id="scene">
        <img
          id="art"
          alt=""
          src={field}
          srcSet={`${smallField} 820w, ${field} 1536w`}
          sizes="(max-width: 760px) 100vw, 73vw"
          fetchPriority="high"
          width="1536"
          height="1024"
        />
        <img
          alt="A cat sits before a door in an Iowa field. Through the crack, a firefly hovers above a path of stars."
          id="print"
          src={threshold}
          srcSet={`${smallThreshold} 680w, ${threshold} 1200w`}
          sizes="(max-width: 760px) 83vw, 50vw"
          fetchPriority="high"
          width="1200"
          height="1200"
        />
        <canvas id="sky" aria-hidden="true" />
        <canvas
          id="isle"
          aria-label="Miniature Iowa landscape, drag to orbit"
          hidden
        />
        <canvas id="model" aria-hidden="true" />
        <button
          ref={handle}
          type="button"
          id="handle"
          aria-label="Open the door and explore the prairie"
          aria-controls="travel"
          aria-haspopup="dialog"
        >
          <span>
            <span aria-live="polite" className="door-invitation">
              Open the door
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 82 47"
              fill="none"
              strokeWidth="2.5"
            >
              <path d="M2 34Q56 45 73 4M55 12 74 3 77 23" />
            </svg>
          </span>
        </button>
      </div>
      <TravelControls />
    </div>
  );
}
