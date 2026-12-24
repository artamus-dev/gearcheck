---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/styles.css"]
---

# gearcheck app

- Scope: whole app (Overview, Gear, Places, Trips, trip wizard, packing page)
- Mode: operate
- Audience: the owner, at a desk for inventory, standing at the cabinet with a phone while packing
- Job: see spend and place per item; turn a trip into a packing list from owned gear
- Constraints: peso amounts (font must contain ₱), hideable amounts, light and dark, CSV import, no login

## Direction contract

- **THESIS:** Every storage place gets a three-letter airport code, so a packing list becomes a route through the house. Refuses the four-stat-cards-and-donut dashboard.
- **OWN-WORLD:** Signage yellow #FFC917 rail with ink #15181B, pale cool ground #ECEFF0, white sheets, green #00804F tag edges for packed, rush red #D93A1F for gaps only. One family, Radio Canada; rank by size alone. Place code chips in yellow everywhere a place appears. Dark theme reverses the sign: dark rail, lit yellow.
- **STORY:** The owner sees what the gear cost, sees where each thing lives, answers four questions about a trip, and fetches the kit place by place, ticking items off.
- **FIRST VIEWPORT:** 220px yellow rail with four sections and counts; page title with Hide amounts, Import CSV, Add gear at the top right; left two thirds total spend at 46px over category bars at true proportion; right 440px next trip as a green-edged bag tag with 47px place codes, counts and a full-width Continue packing action; latest gear table below.
- **FORM:** Airport wayfinding and checked-bag tags, position 3 of the grounded list. seed:15acf4ea847fd7dc. Signature move: place codes as tags, with a route strip on the packing page; a tag's green edge fills its header when its last item is packed.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
