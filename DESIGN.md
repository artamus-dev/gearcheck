---
name: gearcheck
description: Airport wayfinding for a camera cabinet, where every storage place has a three-character code.
colors:
  sign: "#ffc917"
  on-sign: "#15181b"
  sign-hover: "#ffd84f"
  on-sign-2: "#3d3a22"
  rail: "#ffc917"
  rail-ink: "#15181b"
  rail-hover: "#f2b900"
  rail-on: "#15181b"
  rail-on-ink: "#ffc917"
  ground: "#eceff0"
  sheet: "#ffffff"
  well: "#f3f5f6"
  ink: "#15181b"
  ink-2: "#4f585d"
  line: "#d5dbde"
  edge: "#7f8a90"
  go: "#00804f"
  on-go: "#ffffff"
  rush: "#b32a12"
  rush-well: "#ffe9e3"
  strong: "#15181b"
  on-strong: "#ffffff"
  rail-dark: "#0c0e10"
  rail-ink-dark: "#ffc917"
  rail-hover-dark: "#24282b"
  rail-on-dark: "#ffc917"
  rail-on-ink-dark: "#15181b"
  ground-dark: "#15181b"
  sheet-dark: "#20262a"
  well-dark: "#2a3136"
  ink-dark: "#f1f3f4"
  ink-2-dark: "#adb7bc"
  line-dark: "#394248"
  edge-dark: "#808c93"
  go-dark: "#3fbe88"
  on-go-dark: "#0b1d15"
  rush-dark: "#ff9a83"
  rush-well-dark: "#452019"
  strong-dark: "#f1f3f4"
  on-strong-dark: "#15181b"
typography:
  display:
    fontFamily: "'Radio Canada', system-ui, sans-serif"
    fontSize: "2.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  display-phone:
    fontFamily: "'Radio Canada', system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  headline:
    fontFamily: "'Radio Canada', system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  title-lg:
    fontFamily: "'Radio Canada', system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  title:
    fontFamily: "'Radio Canada', system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  title-sm:
    fontFamily: "'Radio Canada', system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  body:
    fontFamily: "'Radio Canada', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Radio Canada', system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.5
  small:
    fontFamily: "'Radio Canada', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  wordmark:
    fontFamily: "'Radio Canada', system-ui, sans-serif"
    fontSize: "1.5625rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  tab-label:
    fontFamily: "'Radio Canada', system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.2
  code-display:
    fontFamily: "'Overpass Mono', ui-monospace, monospace"
    fontSize: "2.9375rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.04em"
  code-plate:
    fontFamily: "'Overpass Mono', ui-monospace, monospace"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.04em"
  code-plate-phone:
    fontFamily: "'Overpass Mono', ui-monospace, monospace"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.04em"
  code-route:
    fontFamily: "'Overpass Mono', ui-monospace, monospace"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.5
  code:
    fontFamily: "'Overpass Mono', ui-monospace, monospace"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
rounded:
  bar: "2px"
  chip: "4px"
  control: "6px"
  sheet: "8px"
  tag: "16px"
spacing:
  control-gap: "0.625rem"
  control-x: "1rem"
  tag-edge: "14px"
  tag-x: "1.5rem"
  sheet-y: "1.5rem"
  sheet-x: "1.625rem"
  column-gap: "1.5rem"
  main-x: "2rem"
components:
  button:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.25rem 1rem"
    height: "2.625rem"
  button-hover:
    backgroundColor: "{colors.well}"
  button-active:
    backgroundColor: "{colors.line}"
  button-primary:
    backgroundColor: "{colors.strong}"
    textColor: "{colors.on-strong}"
    rounded: "{rounded.control}"
    padding: "0.25rem 1rem"
    height: "2.625rem"
  button-sign:
    backgroundColor: "{colors.sign}"
    textColor: "{colors.on-sign}"
    rounded: "{rounded.control}"
    padding: "0.25rem 1rem"
    height: "2.625rem"
  button-sign-hover:
    backgroundColor: "{colors.sign-hover}"
  button-danger:
    backgroundColor: "{colors.rush-well}"
    textColor: "{colors.rush}"
    rounded: "{rounded.control}"
  icon-button:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.control}"
    size: "2.75rem"
  place-code:
    backgroundColor: "{colors.sign}"
    textColor: "{colors.on-sign}"
    typography: "{typography.code}"
    rounded: "{rounded.chip}"
    padding: "0.0625rem 0.5rem"
  place-code-none:
    textColor: "{colors.rush}"
    typography: "{typography.code}"
    rounded: "{rounded.chip}"
  place-plate:
    backgroundColor: "{colors.sign}"
    textColor: "{colors.on-sign}"
    typography: "{typography.code-plate}"
    rounded: "{rounded.sheet}"
    padding: "0.125rem 0.625rem 0.125rem 0.5rem"
  place-plate-none:
    textColor: "{colors.rush}"
    typography: "{typography.code-plate}"
    rounded: "{rounded.sheet}"
  route-stop:
    backgroundColor: "{colors.sign}"
    textColor: "{colors.on-sign}"
    typography: "{typography.code-route}"
    rounded: "{rounded.control}"
    padding: "0 0.75rem"
    height: "2.75rem"
  route-stop-done:
    backgroundColor: "{colors.go}"
    textColor: "{colors.on-go}"
  route-stop-unknown:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.rush}"
  notice:
    backgroundColor: "{colors.sign}"
    textColor: "{colors.on-sign}"
    rounded: "{rounded.sheet}"
    padding: "0.875rem 1rem"
  move-bar:
    backgroundColor: "{colors.strong}"
    textColor: "{colors.on-strong}"
    rounded: "{rounded.sheet}"
    padding: "0.75rem 1rem"
  input:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.75rem"
    height: "2.75rem"
  option:
    rounded: "{rounded.control}"
    padding: "0.625rem 0.875rem"
    height: "3.25rem"
  option-checked:
    backgroundColor: "{colors.sign}"
    textColor: "{colors.on-sign}"
  sheet:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.sheet}"
    padding: "1.5rem 1.625rem"
  tag:
    backgroundColor: "{colors.go}"
    rounded: "{rounded.tag}"
    padding: "14px 0"
  nav-link:
    textColor: "{colors.rail-ink}"
    rounded: "{rounded.control}"
    padding: "0 0.75rem"
    height: "2.875rem"
  nav-link-hover:
    backgroundColor: "{colors.rail-hover}"
  nav-link-active:
    backgroundColor: "{colors.rail-on}"
    textColor: "{colors.rail-on-ink}"
---

# Design System: gearcheck

## Overview
**Creative North Star: "The Airport Sign"**

gearcheck borrows its language from airport wayfinding and checked-bag tags. Every storage place has a three-character code, so a packing list reads as a route through the house. The code is the one thing to look for: on a chip in a list, on a plate in Places, on a stop in the route strip, and at full size on a bag tag.

The world is flat, bright and practical. A signage-yellow rail stands beside a pale cool ground, white sheets hold the work, and near-black ink carries the words. In dark theme the sign reverses: the rail goes near-black and its lettering lights up yellow. Place code chips and plates stay yellow in both.

It is a tool used at a desk and standing at a cabinet with a phone. The system therefore favors large targets, plain words beside every icon that carries meaning, and color that reports a state. It refuses the dashboard of stat cards and a donut chart: spending is one large figure above bars drawn to scale.

**Key Characteristics:**
- Yellow signage rail on a cool ground, reversed in dark theme
- Uniform monospace place codes, and one humanist sans for everything else
- Green for packed, red for missing or wrong
- Flat surfaces separated by tone and hairlines
- Bag tags with thick green edges as the signature container

## Colors
Four voices, all from the airport: signage yellow, sign ink, go green and rush red, over cool neutrals. Each theme-dependent value below is given as light, then dark. In CSS the two share one custom property; the frontmatter lists the dark value with a `-dark` suffix.

### Primary
- **Signage Yellow** (`sign`, #ffc917 in both themes): the first place color, checked options, the current wizard step, notices, text selection, and the action inside the move bar. Text on it is sign ink (`on-sign`, #15181b).
- **Bright Signage Yellow** (`sign-hover`, #ffd84f in both themes): hover on the yellow button only. Written as a literal in the CSS.
- **Soft Sign Ink** (`on-sign-2`, #3d3a22 in both themes): small hint text on a checked yellow option, where second ink would change with the theme. Written as a literal in the CSS.
- **Rail** (`rail`, #ffc917 / #0c0e10): navigation background. Its lettering (`rail-ink`, #15181b / #ffc917) and its active item (`rail-on`, #15181b / #ffc917, with `rail-on-ink` text) swap with it. Hover is `rail-hover` (#f2b900 / #24282b).

### Secondary
- **Go Green** (`go`, #00804f / #3fbe88): bag tag edges, packed stops, completed steps, the "all packed" count in the trip list, form control accent and caret. Text on it is `on-go` (#ffffff / #0b1d15).

### Tertiary
- **Rush Red** (`rush`, #b32a12 / #ff9a83): gear with no place, kit gaps, errors and the armed state of a destructive button. The build deepened this from the brighter red first planned.
- **Rush Well** (`rush-well`, #ffe9e3 / #452019): the fill behind those messages.

### Neutral
- **Ground** (`ground`, #eceff0 / #15181b): page background, and the sticky route strip that sits on it.
- **Sheet** (`sheet`, #ffffff / #20262a): content surfaces, buttons and fields.
- **Well** (`well`, #f3f5f6 / #2a3136): hover fill on sheets, rows, buttons and options.
- **Ink** (`ink`, #15181b / #f1f3f4): text, focus outline and hovered borders.
- **Second Ink** (`ink-2`, #4f585d / #adb7bc): supporting text, table headings, placeholders and idle icon buttons.
- **Line** (`line`, #d5dbde / #394248): hairlines between rows, skeleton bars, steps not reached.
- **Edge** (`edge`, #7f8a90 / #808c93): borders of controls. Stronger than a line because it marks something to press or fill.
- **Strong** (`strong`, #15181b / #f1f3f4, with `on-strong` text #ffffff / #15181b): primary buttons, the pressed segment, spending bars, the tag action, the move bar and the connectors between route stops.

### Place colors
Each place has one of eight fills, chosen by the owner: yellow #ffc917, blue #7cb9ff, orange #ff9a4a, violet #bda6ff, cyan #5dd3e2, pink #ff94bd, sand #d8c39c and grey #b7c2c9. They are the same in both themes and always carry sign ink. Chips, plates, route stops, the bands of a stop's tag and the bars under "Where it is" use them. None is green or red, because those mean packed and missing. The code is always printed, so color is never the only cue.

### Category colors
Used only in the yearly spending bars and their legend, light then dark: cameras #3967df / #32a9fe, lenses #f59569 / #b1582b, accessories #35a7b2 / #098777, memory cards #a62e93 / #d36ebf, lighting #99732b / #e9a700, audio #b88efc / #6e5bdd, other #495157 / #c8d3d9. The owner's own categories count as other. A year can lack any category, so any two colors can touch: every pair is checked to stay apart, also for color-blind eyes. None is green or red.

### Named Rules
**The Lit Sign Rule.** Yellow marks where you are, what you chose or where to go. It is a fill under sign ink, or lit lettering on a dark block such as the reversed rail.

**The Red Means Missing Rule.** Red appears only when something is missing, broken or about to be destroyed. It never decorates and never marks a category.

**The Reversed Sign Rule.** Dark theme reverses the rail and lifts green and red to lighter tones. Signage yellow and its ink do not change.

## Typography
**Interface Font:** Radio Canada (with system-ui, sans-serif), self-hosted, weights 300 to 700. Chosen partly because it contains the peso sign (₱), so amounts never fall back to another face.
**Place Code Font:** Overpass Mono 700 (with ui-monospace, monospace), self-hosted. The owner asked for monospace three-character codes so that chips are uniform.

Radio Canada is open and sign-like, and holds up at small sizes. Overpass Mono comes from the lettering tradition of highway signs. Its font face carries metric overrides (ascent 95%, descent 25%, line gap 0%) that center capitals in the chip.

### Hierarchy
- **Display** (700, 2.875rem, 1.2, -0.03em): total spent, the one large figure on the overview. 2.25rem on phones.
- **Headline** (700, 1.875rem, 1.2, -0.015em): page title.
- **Large title** (700, 1.5rem, 1.2, -0.015em): trip name on a tag, drawer title, wizard question.
- **Title** (700, 1.1875rem, 1.2, -0.015em): section heading on a sheet.
- **Small title** (700, 1.0625rem, 1.2, -0.015em): trip names in the list, gap heading. Navigation labels and the tag action share this size at weight 600.
- **Body** (400, 1rem, 1.5): everything else. Item names, buttons and totals use 600 or 700. The weather assumption is capped at 65ch.
- **Label** (600, 0.9375rem): field labels and segments.
- **Small** (400, 0.875rem): reasons, hints and item counts. Table headings use this size at 600.
- **Code plate** (Overpass Mono 700, 2.25rem, 1.1, -0.04em): place codes on Places, bag tags and packing stops. 1.875rem on phones.
- **Code route** (Overpass Mono 700, 1.125rem) and **Code** (Overpass Mono 700, 1rem): route stops and chips.

- **Wordmark** (700, 1.5625rem, 1.2, -0.02em): the lowercase product name at the top of the rail.
- **Tab label** (600, 0.75rem, 1.2): words under the icons in the phone navigation bar, the smallest text in the system and used nowhere else.

### Named Rules
**The Codes Only Rule.** Overpass Mono sets place codes, the question mark that stands in for a missing one, and the field where a code is typed. Native select menus are the exception: they list code and name together in Radio Canada. Counts, prices, dates and serial numbers stay in Radio Canada.

**The Steady Figures Rule.** Numbers that line up or change in place use tabular figures from Radio Canada, not the monospace face.

## Layout
The shell is a 220px sticky rail beside a fluid column. Main content is capped at 1320px, with 1.75rem padding above, 2rem at the sides and 4rem below. Each page opens with its title on the left and its actions on the right.

Two-column pages pair a fluid column with a fixed one: 340px to 440px for the next trip on the overview, 21rem for the side column on Places and on the packing page. Column gaps are 1.5rem, up to 2.25rem on the packing page. The wizard is capped at 52rem. Rows are generous: 2.875rem in tables, 3.75rem on packing lists.

- **From 1720px:** content is capped at 2400px. The overview has three columns. Gear, Places and packing get a 27rem side column. On Gear that column totals what is shown, or holds the edit form in place of the drawer, so the list stays in use. Stops on a packing list and cameras run in two columns.
- **Up to 1180px:** two-column pages become one column. The category column and the item counts beside bars are hidden.
- **Up to 760px:** the rail becomes a fixed bottom bar with five sections and the theme switch. Labels stay under their icons and the wordmark goes. Main padding is 1.25rem by 1rem, with 6.5rem below to clear the bar. The next trip moves above spending. Hide amounts, Import CSV and Export stats shrink to icons that keep their accessible names; other head actions keep their words. Tables drop the brand, date and place columns, and the place chip with its name moves under the item name.

The route strip sticks to the top while packing, so remaining stops are always in reach.

## Elevation & Depth
The system is flat. Depth comes from tone: ground, then sheet, then well on hover, with hairlines between rows. Sheets and tags have no shadow. Only elements that float over scrolling content cast one.

### Shadow Vocabulary
- **Floating** (`box-shadow: 0 8px 24px rgb(0 0 0 / 0.28)`): the move bar that appears when gear is selected, and the notice toast.
- **Bottom bar** (`box-shadow: 0 -4px 16px rgb(0 0 0 / 0.16)`): the rail on phones.

The drawer uses a backdrop (`rgb(12 14 16 / 0.55)`) in place of a shadow.

### Named Rules
**The Floating Only Rule.** A shadow means content is scrolling underneath. Anything resting on the page is flat.

## Shapes
Corners grow with the object: 2px on bars and step marks, 4px on chips, 6px on controls, 8px on sheets, messages and code plates, and 16px on bag tags. The drawer is square and fills the height of the window.

Controls have a 1px `edge` border and sheets have none. A dashed red line is reserved for a missing place: 1px on chips and route stops, 2px on plates. The bag tag is recognized by its 14px green bands at top and bottom, clipped to the rounded corners.

Icons are Phosphor at 1.25em: regular weight in most buttons, bold in navigation and on add actions, filled for warnings.

## Components

### Buttons
Plain and sturdy, with words that name the action.
- **Shape:** 6px corners, at least 2.625rem tall, 0.25rem by 1rem padding, weight 600. Page head buttons are 2.75rem square or larger on phones.
- **Default:** sheet fill and edge border. Hover fills with well and darkens the border to ink. Active fills with line.
- **Primary:** strong fill with on-strong text. Hover mixes 16% sheet into the fill.
- **Sign:** yellow fill, used on the move bar. Hover is the brighter `sign-hover` (#ffd84f).
- **Danger:** rush well fill, rush border and text. It is the armed state of a button that asks once more; it disarms on blur.
- **Bare:** no fill or border until hover, used on the move bar.
- **Disabled:** 60% opacity and a progress cursor, because buttons are disabled only while work is running.
- **Focus:** 3px ink outline, offset 2px. On the rail it uses rail ink, on the move bar on-strong, on a notice sign ink, and on the tag action sign yellow.
- **Icon button:** 2.75rem square, second ink, always with a hidden text name.

### Place Codes
The signature of the system. A code is exactly three capital letters or digits.

- **Chip:** the place's color as fill, sign ink, 4px corners, with a minimum width of three characters so all chips match. The place name sits beside it. Trip rows show a run of chips alone, in route order, with hidden names.
- **Missing place:** a dashed red outline around a question mark, with the words "No place yet".
- **Badge:** Verified or Unverified beside an item's name, 0.8125rem at weight 600 with 4px corners. Verified is ink on well with a check. Unverified is secondary ink in an `edge` outline. Neither uses green or red, because those mean packed and missing.
- **Plate:** the chip at sign size, on Places, bag tags and packing stops. 8px corners, code at 2.25rem (1.875rem on phones). A missing place gets a dashed 2px red outline at the same width.

### Bag Tag
A sheet between two 14px bands, 16px corners. The bands are green, except on a packing stop, where they take the place's color until the stop is packed. It holds the next trip, each stop on the packing page, and the first-run panel.

- **Tag action:** a full-width strong strip, at least 3.5rem tall, at the foot of the next-trip tag, with the action on the left and progress on the right.
- **Packed:** when the last item at a stop is ticked, green runs down from the top band and fills the header (280ms). Header text turns to on-go and shifts up 7px, half the height of the band, so it sits in the center of the whole green block.

### Route Strip
A row of stops in their place's color joined by 3px strong connectors, at least 2.75rem tall. Each shows a code and how many items remain. A finished stop turns green and shows a check in place of the count. A stop with no known place has a sheet fill, a dashed red outline and a red question mark until it is packed. The strip scrolls sideways when the route is long and keeps the next stop in view. On phones the connectors shorten from 1.25rem to 0.5rem.

### Sheets
Sheet fill, 8px corners, no border or shadow, 1.5rem by 1.625rem padding (1.125rem by 1rem on phones). Rows inside are separated by hairlines, not nested boxes.

### Inputs and Options
- **Fields:** sheet fill, edge border, 6px corners, at least 2.75rem tall. The label sits above at weight 600 and help text sits below. Hover darkens the border to ink.
- **Selects:** the native control with a drawn chevron in second ink, 1rem wide and 0.75rem from the end, with its own value per theme.
- **Options:** the whole bordered row is the target, at least 3.25rem tall. When checked, the row fills yellow and its native checkbox or radio stays visible.
- **Segments:** a joined group with an edge border. The pressed segment is strong.
- **Errors:** a sentence in rush, or a rush well message with a filled warning icon. Never color alone.

### Move Bar
A sticky bar at the foot of the gear list while items are selected. Strong fill with on-strong text in both themes, so it is dark on the light theme and light on the dark one. 8px corners and the floating shadow. It holds the count, a place select, the yellow Move button and a bare Clear button.

### Wizard Progress
Four equal bars, 0.5rem tall with 2px corners: green when done, yellow for the current step, line for the rest. No step count is printed; the question itself is the heading.

### Navigation
A bold icon, a word and a count. Items are at least 2.875rem tall with 6px corners. The active item is a solid inverted block: ink with yellow text on the light rail, yellow with ink text on the dark one. Phones show six tabs, which is the most that fits, so there the theme button sits in the overview header.

### Tables
Hairline rows with no stripes or vertical lines. Headings are small and second ink; the sorted one turns ink and shows an arrow. Prices align to the end. Selected rows take a 16% yellow tint.

### Spending Bars
Strong bars, 1.25rem tall, drawn to scale from zero against the largest group. The exact total sits at the end of each row. By category and by brand every bar uses the same color, because length carries the meaning. By year each bar is split by category in the category colors, always in the same order with 2px gaps, under a legend. Pointing at a part names it and gives its amount, and screen readers get the same amounts as a list.

### Messages
A notice is a yellow toast fixed at the bottom right, up to 32rem wide, with the floating shadow and a dismiss button. On phones it spans the width above the navigation bar. A notice about one removed item clears itself after 8 seconds, paused while it has hover or focus; import results and errors stay until dismissed or replaced. While a notice shows, the page gains bottom padding so it never hides the last rows, and it sits above the move bar when both are present. When it reports a removal from a packing list it offers Undo as an underlined bold word. Problems and kit gaps use rush well. Loading shows skeleton bars that fade between full and 45% opacity.

### Last known location
The edit form opens with a recessed well that holds the last known place tag, a sentence with its date, one confirm button and the full history folded away. In lists the same fact is one small line under the place tag, such as "packed for Pool day" or "last in Dry Cabinet". A started trip shows a check-in sheet above its list until every packed item is marked back.

### Hidden and retired gear
A recessed well under the edit form explains both choices next to their buttons. Once used, the well moves to the top of the form and offers the way back. In lists, "Retired" with its date stands where the place tag was, and the name turns second ink. Hidden gear without a place shows a grey `---` tag with "No place needed", never the red question mark.

### Cables to bring
The first block beside a packing list. Each kind of cable is a bold name, the model's advice on how many, then the items it charges in small secondary text. It is hidden when nothing on the list has a cable set.

### Wishlist
One sheet per wish, as many side by side as fit at 27rem. The monthly amount is the largest thing on it, in the same style as a shutter count, above a progress bar and one sentence on this month. A sheet with the total for all wishes sits above them, or in the side panel from 1720px. "I bought it" turns into the primary button once the price is saved in full.

### Motion
Motion confirms a change of state. Hover fills take 150ms, bars and route stops 240ms, the drawer 220ms and a packed header with its shift 280ms, all on `cubic-bezier(0.2, 0.8, 0.2, 1)`. Reduced motion turns all of it off.

## Do's and Don'ts

### Do:
- **Do** show the place code wherever a list or table says where an item lives.
- **Do** set place codes in Overpass Mono 700 (native select menus excepted) and keep it at exactly three characters.
- **Do** keep signage yellow (#ffc917) under sign ink (#15181b) in both themes.
- **Do** show an unknown place as a dashed red question mark on chips, plates and route stops, with "No place yet" in visible or hidden text.
- **Do** offer Undo in the notice when an item is taken off a packing list.
- **Do** pair packed green with a word, a check or a count.
- **Do** route every amount through the shared money component so that hiding amounts covers it.
- **Do** define a light and a dark value for each new theme color.

### Don't:
- **Don't** use Overpass Mono for prices, counts, dates or headings.
- **Don't** use rush red for decoration, categories or emphasis.
- **Don't** set yellow text on a sheet or on the light ground.
- **Don't** add shadows to sheets, tags or anything else that rests on the page.
- **Don't** replace the total and its bars with a row of stat cards or a donut chart.
- **Don't** color the category and brand bars. Only the yearly bars use the category colors.
- **Don't** hide a navigation label behind its icon on phones.
