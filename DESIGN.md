# Let's Get Moving: design notes

**Visitor:** someone in Tucson with a moving date, usually on a phone, asking "will they take my stuff, when, and how much?"
**Action:** call, or send a quote request. **Idea:** the green truck from the logo works one full day, 7 AM to 9 PM, their real hours. Scroll drives it.
**Type:** Overpass, drawn from the lettering on US highway signs. **Colour:** highway-sign green for actions, asphalt for the loading bay, sand for the desert, lane-stripe yellow for focus.
**Pictures:** no photo of the real crew or truck exists, and the old ones were AI-made people. Every picture is now rendered from our own 3D models. Real photos should be added when the owner has them.

## Facts
Kept: name, phone, email, hours, towns, services, 85706. Review: Charity S., Moving Help, 11 Feb 2024.
Removed because nothing backs them: "10+ years" (BBB lists a 2023 start), three testimonials, "licensed and insured", "background-checked", "family owned", "most trusted". Put back only with proof from the owner.

## Critique and fixes
1. Cacti ran behind the headline: that ground is now kept clear.
2. Boxes hung in the air when the truck filled: each item now rests on a real surface.
3. The truck scrolled away while tapping items: side by side on desktop, pinned on phones.
4. Services were plain text: added the safe and the dusk picture.
5. Lettering squashed as the truck's side rolled up: it now rolls like a shutter.
6. Three quote buttons on one phone screen: the hero one is gone there.
7. A failed form kept nothing before: text now stays, with a retry and the phone number.

## Working on it
`sh tools/build.sh` rebuilds `public/js` from `src`. `node tools/dev.mjs` previews on http://localhost:4190 with a pretend form.
`?motion=on` or `?motion=off` overrides the visitor's reduced-motion setting. `tools/pictures.py` converts studio shots (`src/dev.js`).
Pushing to `main` publishes to Railway.
