# Boatyard: parts named by what they are (21 Dec 2026)

## What was wrong

New-player playtest, 17 Dec 2026, finding 6: the Boatyard's part names were trade names. "Pixhawk
plus a separate safe-mode box", "em-trak B921, Class B", "RockBLOCK 9603N (Iridium)", "Two Victron
MPPT 75/15", "Thrusters", "AIS", "Antifouling paint". A first-time player picking parts could not
tell what most of them were.

## What changed

Only the words the Boatyard page shows (`sea3d/src/yard/words.ts`, `tidyCatalog`). The parts catalog
itself (`sea3d/public/parts-catalog.json`, the team's real shopping list) is untouched, and so are
part ids, weights, power figures, odds and saved designs.

- Each of our kayak's 27 named options now leads with what it is: "Two motors", "Main computer and a
  backup", "Two-way satellite radio", "Solar-powered tracker", "Ship beacon", "Two chargers",
  "Bottom paint". Its make and model sit behind the option's "i" ("The part: Two Blue Robotics
  T200."), except where the old name was only a size (solar panels, lead).
- Eight group names: Thrusters to "Motors", Solar charge controllers to "Chargers for the solar
  panels", Autopilot to "Autopilot computer", Satellite modem (two-way) to "Satellite radio (calls
  home)", Backup beacon to "Backup tracker", AIS to "Ship beacon (shows the boat to ships)",
  Navigation light to "Night light", Antifouling paint to "Bottom paint (keeps weed off)".
- A few descriptions lose their shorthand: "the second box steers 070°" is "the backup steers
  east-north-east, towards Portugal"; "0.1 kn slower" is "0.2 km/h slower"; "If the Iridium modem
  goes quiet" is "If the satellite radio goes quiet".
- The plain name is used only where the catalog's own name is the one expected, so another boat's
  part under the same id (the Randolph boats, the sailboats) keeps its words.

Before and after, the autopilot group: "Autopilot: Pixhawk plus a separate safe-mode box" /
"Pixhawk only"; now "Autopilot computer: Main computer and a backup" / "Main computer only".
Picture: `13-boatyard-plain-part-names.png` in the project files.

## Checks

- Unit tests 736 pass (735 before). The new test in `sea3d/tests/yard.test.ts` runs the real catalog
  through `tidyCatalog` and fails if any option name, description or group name still carries a make
  or trade word (Pixhawk, T200, em-trak, RockBLOCK, Iridium, Victron, MPPT, LiFePO4, Globalstar,
  Echomax, Davis, Hella, Interlux, Class B, servo, Thruster, AIS). `tsc --noEmit` clean.
- Seen on the built page in a cloud browser at 1600 x 900: the groups and options read as above.

## Left

The "Other" group ("Hull material: Polyethylene (rotomoulded)") and the other boats' own parts were
not reworded. The 3D labels inside the hull ("Autopilot (Pixhawk)", "AIS: em-trak B921") still use
makes.
