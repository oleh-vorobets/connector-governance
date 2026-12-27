---
version: 1
slug: "web"
primary_target: "web"
related_targets: []
---

# Administrator dashboard

Mode: Operate. Audience: Trinity's IT administrators, at a desk in daylight, a few times a week. Job: decide which connectors are approved, publish the decision, and see which computers have not confirmed it.

Surfaces: sign-in, connectors, computers, history, plus their error, not-found, loading, and empty states. This replaces the pink "Sealed Pack" world, which is now the anti-reference. The user chose this direction, "Calm blue", from five options shown on the connectors screen.

## Direction contract

THESIS: A quiet, businesslike tool for a healthcare IT department. The table is the product; colour appears only where it says something.

OWN-WORLD: White bar and white tables on a pale blue-grey page (#f6f8fb). One blue (#1f5fbf) for what is in force and what can be pressed. Amber (#ffe3a3, #fff8e8) only for what is not in force yet. Red (#b42318) only for failures. Ink is navy (#17233a). Corners of 6 and 8px, hairline borders, Geist, tabular numerals.

STORY: The administrator sees what employees can connect to, changes it, reviews the change before it reaches everyone, and watches the bar fill as computers confirm.

FIRST VIEWPORT: A white bar with the product name, three underlined tabs, language, and account. Below, the page title, one plain sentence with the policy version and what needs attention, and a thin bar across the page. Then search and filters, then the connector table. Changes gather in a white bar at the bottom with the primary action, Review and publish.

FORM: Standard admin conventions on purpose, chosen by the user over four more expressive options. The bar has one part per computer and keeps its place when a computer confirms; above 60 computers it has one part per status. Motion: state changes only, 180 ms.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

Trinity's logo and colours. "Connector Governance" is a working title.
