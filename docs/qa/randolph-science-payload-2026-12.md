# The Randolph team's science payload in our model (Dec 2026)

On 28 Nov 2026 the Randolph team asked (issue #50) which science instruments we would put
on their boat, and whether our model could test what theirs leaves out: the drag of the
mounts, weed catch and payload failures. Their own run (043d) added only weight and a
steady electrical load. This note records how we turned the mounts into numbers, what we
ran and what came out. Everything here is our model of their boat, not their simulator.

## What we ran

- Boat: `configs/randolph_rev_f.yaml`, our edit of their Rev E3 file with Rev F's three
  numbers (28.7 kg, 34.06 Wh a day, the new modem's name).
- Route: their plan B, Hatteras to a holding point 30 km south of the Lizard
  (`randolph_cornwall_b` in `src/boatsim/mc/sensitivity.py`).
- Variants: the seven `science_*` rows in the same file, each paired with plan B on the
  same launch days and the same random draws.
- Weather: ERA5 wind and waves, GLORYS12 daily currents, launches from April to June of
  2021 to 2025, every voyage ended on 30 November ("Sensitivity study" workflow).

## How a mount becomes a number

Our hull drag is `0.5 x rho x wetted area x Cf x form factor x (1 + wave) x V^2`. At
0.45 m/s on a 1.43 m waterline Cf is 0.0054 (ITTC 1957), so the bracket is about 0.0065.
A part with drag area `Cd x A` (m^2) is the same as `Cd x A / 0.0065` m^2 of extra wetted
area, and that is how each mount goes in. Rev F's wetted area is 0.78 m^2.

| Mount | Cd x A (m^2) | Extra wetted area | Share of hull drag |
|---|---|---|---|
| Transom boss for the temperature sensor, faired: 25 mm across, 12 mm proud, Cd 0.3, in the hull's wake (half speed) | 0.00002 | 0.004 m^2 | 0.5% |
| The same boss not faired and in clear water: Cd 1.0 | 0.0003 | 0.05 m^2 | 6% |
| Sensor cable, 7 mm, 60 mm of it under water, in clear water: Cd 1.2 | 0.0005 | 0.08 m^2 | 10% |
| Hydrophone flush in a pocket, 110 x 65 mm opening: cavity Cd 0.02 | 0.00014 | 0.022 m^2 | 3% |
| Hydrophone standing 35 mm proud: 73 x 35 mm face, Cd 0.8 | 0.002 | 0.31 m^2 | 40% |

Every Cd is a GUESS from textbook values for bluff bodies, faired bodies and open
cavities. The point of the table is the size of the steps: on a hull this small, a bare
cable or a proud instrument costs more drag than every kilogram of payload.

## The rows

| Row | Weight | Power a day | Wetted area | Other |
|---|---|---|---|---|
| plan B (Rev F) | 28.7 kg | 34.06 Wh | 0.78 m^2 | |
| `science_core` | +0.12 kg | +1.2 Wh | 0.784 | boss faired, cable hidden behind the stern post |
| `science_core_bluff` | +0.12 kg | +1.2 Wh | 0.90 | boss not faired, cable in clear water |
| `science_full` | +0.30 kg | +1.6 Wh | 0.806 | hydrophone flush in a pocket |
| `science_full_proud` | +0.30 kg | +1.6 Wh | 1.10 | hydrophone proud; weed catch 0.0034 a day (1.5 times), clears at 0.2 a day |
| `science_core_weed` | +0.12 kg | +1.2 Wh | 0.784 | weed catch 0.003 a day (the keel fairing's credit lost), clears at 0.2 a day |
| `science_core_fault` | +0.12 kg | +1.2 Wh | 0.784 | electronics failures 0.003 a day (1.2 times): a payload fault can take the main box |
| `science_limit` | +0.5 kg | +5 Wh | 0.806 | their limit case, mounts faired |

The weed and fault rows are "what if their rule is broken" cases. Their rules (nothing
that catches weed, every payload behind its own fuse and switch) are meant to make both
impossible; the rows show what the rules are worth.

## Results

To be filled in from the run (see the PR and issue #50).
