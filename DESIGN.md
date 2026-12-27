---
name: Connector Governance
description: A calm, businesslike tool for healthcare IT administrators, where color appears only when it says something.
colors:
  ground: "#f6f8fb"
  surface: "#ffffff"
  band: "#edf1f7"
  line: "#dde4ee"
  control: "#6f7d93"
  ink: "#17233a"
  muted: "#54627a"
  primary: "#1f5fbf"
  primary-hover: "#174a97"
  primary-tint: "#e8f0fc"
  on-primary: "#ffffff"
  pending: "#ffe3a3"
  pending-tint: "#fff8e8"
  danger: "#b42318"
  danger-hover: "#8c1a12"
  danger-tint: "#fdf1f0"
typography:
  2xl:
    fontFamily: "Geist, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: "2.25rem"
    letterSpacing: "-0.025em"
  xl:
    fontFamily: "Geist, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: "1.75rem"
    letterSpacing: "-0.025em"
  lg:
    fontFamily: "Geist, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: "1.625rem"
  base:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: "1.5rem"
  sm:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: "1.25rem"
rounded:
  md: "6px"
  lg: "8px"
  full: "9999px"
spacing:
  gutter: "1rem"
  gutter-sm: "1.5rem"
  gutter-lg: "2.5rem"
  content: "86rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-primary}"
  text-field:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "44px"
  filter-selected:
    backgroundColor: "{colors.primary-tint}"
    textColor: "{colors.primary}"
  unpublished-tag:
    backgroundColor: "{colors.pending}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    padding: "0 10px"
  table:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
---

# Design System: Connector Governance

## Overview

**Creative North Star: "Calm Blue"**

A quiet, businesslike tool for healthcare IT administrators. The table is the product. A white bar and white boxes sit on a pale blue-grey page, and color appears only where it says something. The familiar admin conventions are deliberate: the user chose them over four more expressive options.

**Key Characteristics:**

- White surfaces with hairline borders on a pale page; light scheme only.
- State told in one sentence, drawn as a thin bar, then listed in a table.
- Blue for in force or pressable, amber for not in force yet, red for failures.
- One typeface with tabular numerals, in English and Ukrainian.

## Colors

- **Blue** (`primary`): the main button, current page, selected filter, switch that is on, text links, focus ring, and approved and confirmed marks. `primary-hover` deepens it; `primary-tint` backs a selected filter, the current page in the narrow menu, the message after publishing, and the group to be approved in the review.
- **Amber** (`pending`, `pending-tint`): the "Not published" tag is `pending`; a row with an unpublished choice and a cell with a missing confirmation are `pending-tint`. Text on amber is ink, or muted for second lines.
- **Red** (`danger`, `danger-hover`, `danger-tint`): errors, failed computers, and policy files that had to be restored. The confirm button of a destructive dialog is also red.
- **Neutrals:** `ground` is the page and `surface` everything on it. `band` is for hover, disabled controls, and the group to be blocked. `line` draws hairlines and `control` the edges of controls. `ink` is text; `muted` is for explanations, headings of columns, and inactive navigation.

**The Not In Force Yet Rule.** Amber marks only an unpublished choice or a missing confirmation. It is never a general warning.

**The One Blue Rule.** Blue means in force or pressable, and there is no second accent. Approved rows are not tinted: the switch and its words say enough.

**The Blocked Is Normal Rule.** Blocked is the normal state, so it is neutral: a plain row, an outlined switch, and muted or ink text. It is never red.

**The Second Signal Rule.** No status is told by color alone. Each has its own mark or icon and a word beside it.

## Typography

**Font:** Geist (with sans-serif fallback), chosen because it covers Ukrainian; loaded with Latin and Cyrillic subsets. Tabular numerals are on everywhere, so times and versions line up. The sentence under a title is at most 48rem wide, and longer guidance is held to 65ch.

- **Headline** (`2xl`, 600, tight tracking): the page title, at every width.
- **Title** (`xl`, 600, tight tracking): dialogs and empty states. Version numbers in the history use this size at 700.
- **Lead** (`lg`, 600): the product name from 640px, and the name of a row below 1024px.
- **Body** (`base`, 400): table values and running text. 500 for navigation, 600 for buttons, field labels, statuses, and row names, 700 for the count that needs attention.
- **Label** (`sm`, 400): explanations, second lines, and notes. Column headings use 600.

## Layout

One centered column of at most 1376px (`spacing.content`), with side gutters of 16px, 24px from 640px, and 40px from 1024px. The bar spans the window and is at least 64px high. A page title starts 24px below it, or 32px from 1024px. Spacing follows a 4px step: 24px between the header and the content, 16px between a toolbar and its table, 8 to 12px between controls. Rows are at least 64px high under a 44px heading; cells have 12px side padding, 16px from 1280px.

**The Labelled Block Rule.** Below 1024px every table row becomes a block of labelled values, in two columns from 640px. On the connectors page the switch comes right under the name. No column is dropped, and tables do not scroll sideways.

## Elevation & Depth

White on pale grey and hairlines separate the parts. There is one shadow, **Float** (`box-shadow: 0 8px 24px rgb(23 35 58 / 0.16)`), for the dialog and the draft bar. The dialog also dims the page with ink at 50%.

**The Resting Flat Rule.** A surface in the page flow has a border and no shadow. Only a layer that covers other content gets the shadow.

## Shapes

- **8px** (`rounded.lg`): boxes, meaning tables, dialogs, notices, empty states, the draft bar, and the sign-in form.
- **6px** (`rounded.md`): controls, and groups inside a box.
- **Full** (`rounded.full`): the switch, status marks, coverage strip, and "Not published" tag, and nothing else.

Boxes and controls have 1px borders; the switch and status marks have 2px. Icons are 2px strokes with round caps on a 24px grid, shown at 20px, or 18px beside a status. They are decorative, and the text beside them carries the meaning.

## Components

### Buttons

40px high, 44px on sign-in, with semibold text.

- **Primary:** blue with white text, for the main action of a view.
- **Secondary:** white with a control edge; hover adds the band and an ink edge.
- **Quiet:** underlined ink text with no visible border, for discarding and for an action repeated in every row.
- **Danger:** red, only as the confirm button of a destructive dialog.
- **States:** press moves it down 1px. Focus is a 2px blue ring with a 2px offset. Disabled uses the band, a hairline, and muted text. Pending keeps focus, ignores clicks, and shows a spinner.

**Fields and Filters.** Fields are white with a control edge that turns ink on hover. Form fields are 44px with a visible label above; search is 40px with an icon and an accessible name. An error doubles the edge in red and adds an icon and a message. Filters are 40px white boxes with a hairline; the selected one has a blue edge, pale blue fill, and semibold blue text. Status filters show a mark and a count, and the selected one drops the mark.

**Switch.** A 42 by 24px track with the state in words beside it. On is blue with semibold blue words; off is white with a grey-blue edge and thumb and muted words. A changed row says what will happen ("Will be approved") and carries the "Not published" tag.

**Status Marks.** An 18px circle beside a word. **Confirmed** is solid blue with a check, **outstanding** an empty solid outline, **failed** solid red with an exclamation mark, and **silent** an empty dashed outline. Approved, blocked, and restored files use a check, a crossed circle, and a return arrow instead.

**Policy Sentence and Coverage Strip.** One muted sentence under the title gives the version, how many computers confirmed it, and in bold ink how many need attention. Below it runs an 8px bar across the column, in the order confirmed (blue), outstanding (grey), failed (red), silent (white with an outline).

**The Strip And Sentence Rule.** The strip is hidden from screen readers, so it never stands without the sentence. It has one part per computer up to 60, then one part per status, sized by its share. A part keeps its place and changes its look when a computer confirms.

**Tables.** One white bordered box with a sticky heading and a hairline between rows. The first cell names the row in semibold and may hold a muted second line.

**The Published And Confirmed Rule.** Published and confirmed stand side by side in a computer's row. Until the computer confirms the current version, the second cell is pale amber and says "Not confirmed". An older version does not count.

**Navigation.** Tabs in the white bar: muted, and ink with a grey underline on hover. The current one is blue with a 2px blue underline. Icons are hidden between 1024px and 1280px. Below 1024px a menu button opens the links, language, and account inside the bar, and the current link is pale blue.

**Draft Bar and Dialog.** Unpublished choices gather in a floating white bar at the bottom of the window, with the count, a quiet discard, and a primary review. Review opens a dialog that groups what will be approved, on pale blue, and what will be blocked, on the band. A dialog is at most 512px wide, with its buttons under a hairline and the confirm last; below 640px each button takes the full width.

**Notices and Empty States.** An error notice is pale red with a red edge and icon, ink text, and a way to recover when there is one. After publishing, a pale blue line with a confirmed mark gives the version. An empty state is a white box that says what will appear or what to do next.

**Motion.** State changes only, over 180ms with `cubic-bezier(0.2, 0, 0, 1)`. A dialog fades in and rises 12px, placeholders pulse, and a pending button spins. Reduced motion makes all of it instant.

## Do's and Don'ts

### Do:

- **Do** use the tokens in `web/src/styles/globals.css`; Tailwind's own colors, text sizes, radii, and shadows are switched off.
- **Do** check layouts in both English and Ukrainian.

### Don't:

- **Don't** use amber (#ffe3a3, #fff8e8) for anything already in force.
- **Don't** use red (#b42318) for blocked connectors or silent computers.
- **Don't** tint approved rows or add a second accent color.
- **Don't** put a shadow on a surface that rests in the page.
