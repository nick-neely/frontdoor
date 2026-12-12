# Prairie

A visitor meets Nick before anything else. In one breath he says where he lives, what he does, and the question he is working on. Someone who came for a Post can go straight to Writing. Someone who lingers might notice the cat looking through a door in an Iowa field.

## The front door

Keep the outside ordinary enough for the view through the crack to feel impossible. The fields, trees and buildings belong to an engraved Iowa sunset. The gap in the door reveals a firefly and a winding road made of stars. Save the floating island and the farmhouse for the bend in that road.

- Keep the greeting, one short paragraph, writing and contact together. Work and Projects are available through ordinary links. Leave the evidence on those pages.
- Use the field as the right side of the composition on wide screens. Fade its edges into the page. Leave enough quiet ground behind the greeting that it can be read without a text panel.
- On a phone, the introduction and links come first. The print fills the width below them. The reader can scroll straight through it.
- The Night Watch mark is an amber arch, a cat and a single star. The handwritten name is part of the signature. The mark also works alone at favicon size.
- The door is optional. Site navigation, reading, contact and subscriptions work independently of the scene. Keep a visible way back outside and return focus to the handle.

## Type and colour

The page starts in the dark theme. The reader can switch themes from the footer. The illustration keeps its dusk colours in daylight. Check the fade, the invitation and the arrow against both grounds.

| Role | Treatment |
| --- | --- |
| Page | Warm black `#0e0b08` or warm white `#f8f7f3`. Use the theme tokens in `src/styles.css`. |
| Signal | Amber `#f5a524` on dark. Use the darker `--signal` on light for text, underlines and focus. |
| Display | Petrona, with close spacing. In the greeting only Nick's name takes italic and amber. |
| Voice | Hanken Grotesk for reading, navigation and controls. Keep the home paragraph conversational and short. |
| Hand | Caveat for the signature and the invitation beside the door. |
| Technical detail | JetBrains Mono for code, dates and metadata. |

## Beyond the threshold

A firefly chooses where to gather light, which lamp to tend and when to change course. The train responds to the same lamps. A visitor can send a gust, follow an individual, or simply watch the crew work. Preserve the ability to see a decision and its consequences. Leave the explanation of agentic software engineering to Nick's writing.

The print, hinge and live portal share a projection. A visitor who drags the door should see around it. Crossing the sill follows the same light into the same world. Keep the camera continuous on the way out too, even when the trip is interrupted.

## Reading and finding things

The other pages carry the same signature, type and colour. Small ink drawings give each of the primary destinations a local detail. The book, the cat watching a light and the laptop with coffee belong beside their headings. Keep the immersive scene on Home.

Give prose a comfortable measure and let wide figures and code use more room when needed. Preserve heading links, captions, keyboard access to copy controls and visible focus. Keep technical labels quiet. Shared UI primitives live in `src/components/ui`. Error pages use the same shell and offer a way back.

## Motion doctrine

**Motion confirms an action the reader took. Nothing moves because it scrolled into view.**

The first view is a still print. Interest can warm the scene without playing it. A hover or focus can move the invitation slightly. A drag moves the hinge. Activation opens the door. Only inside that invitation can the inhabitants move on their own. Sound starts off and stops on exit.

Route changes, a shared Post title, a link underline, a copy confirmation, a Uses popover and a successful subscription can all give short feedback. Keep the reading surface still. Avoid scroll effects, automatic entrances and cursor followers.

Respect reduced motion from the first frame. Cut directly between views, keep the landscape still, and offer manual steps through the simulation. Pause and resume are available in the moving world. Without WebGL, keep the same door and a keyboard-accessible panorama of constellations. Without JavaScript, keep the illustration and every ordinary link.

## Before shipping a change

Read the introduction at phone, tablet and desktop widths in both themes. Try the door on a cold connection. Open, interrupt, drag, step through a repair and return. Try changing routes and coming back. Check Writing with the development fixture and make sure the print and the 3D assets still load separately. The model sources and export instructions live in [assets/prairie](assets/prairie/README.md).
