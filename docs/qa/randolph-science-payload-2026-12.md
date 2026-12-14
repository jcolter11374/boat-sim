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

## Results (run 49332757535)

Rev F (`configs/randolph_rev_f.yaml`), Hatteras to the hold on plan B, one launch every
2 days from 1 April to 30 June, 2021 to 2025: 230 voyages per row, the same weather and
the same luck for each, so each row is compared with plan B voyage by voyage. "Gained" is
voyages that finish with the payload and not without; "lost" the reverse; "chance" is
how likely a split that uneven is if the payload made no difference (sign test). Our
model of their boat, not their simulator.

| Row | Finished | Odds (95% range) | Gained | Lost | Chance | Median days | Lowest battery charge |
|---|---|---|---|---|---|---|---|
| Plan B, no payload | 100 of 230 | 43% (37 to 50) | | | | 109 | 75% |
| `science_core`: core, boss faired, cable hidden | 97 | 42% (36 to 49) | 13 | 16 | 71% | 105 | 72% |
| `science_core_bluff`: boss not faired, cable in the flow | 92 | 40% (34 to 46) | 12 | 20 | 22% | 115 | 66% |
| `science_full`: core, flush hydrophone, AIS | 93 | 40% (34 to 47) | 12 | 19 | 28% | 110 | 66% |
| `science_full_proud`: hydrophone proud, catching weed | 67 | 29% (24 to 35) | 7 | 40 | under 1% | 125 | 0% |
| `science_core_weed`: core, cable holds weed | 95 | 41% (35 to 48) | 11 | 16 | 44% | 107 | 71% |
| `science_core_fault`: a payload fault can take the main box | 89 | 39% (33 to 45) | 13 | 24 | 10% | 106 | 70% |
| `science_limit`: 0.5 kg and 5 Wh a day, mounts faired | 90 | 39% (33 to 46) | 13 | 23 | 13% | 109 | 53% |

Passage time, for voyages that finish both ways: the faired core costs nothing we can see
(47 faster, 37 slower); the unfaired boss is slower in 57 of 80 (median 3.7 days); the
proud hydrophone is slower in 54 of 60 (median 16.4 days).

What it says:

1. **The core payload, faired, is free in our model.** 97 against 100 finishes, and the
   voyage-by-voyage split (13 gained, 16 lost) is what chance gives. Weight and power at
   this size do not show.
2. **Drag is what costs, not weight or power.** The same instruments with the boss left
   bluff and the cable in the flow drop to 92 finishes and add about 4 days. That is not a
   proven loss at 230 voyages (chance 22%), but the slower passage is clear.
3. **A hydrophone standing proud of the hull is the one clear loss.** 67 finishes against
   100, 40 voyages lost against 7 gained, 16 days slower, and it is the only row where the
   battery runs flat (the boat is at sea longer and slower, so less sun per mile). The
   flush hydrophone in a pocket costs about what the bluff boss does.
4. **Their two rules are worth keeping.** Breaking "nothing that catches weed" with only a
   cable costs little here (95), but breaking "every payload behind its own fuse and
   switch" costs 11 finishes (89; 24 lost against 13 gained, chance 10%).
5. **The 0.5 kg and 5 Wh a day limit is safe for power.** Lowest charge 53% against 75%;
   the boat never runs low. Finishes 90 against 100 is suggestive, not proven (chance 13%).

Limits: the drag figures are our estimates (see the working above), not tank or CFD
numbers, and the weed rates for the "rule broken" rows are assumptions. 230 voyages can
show a loss of about 8 points or more; smaller effects need more launches.
