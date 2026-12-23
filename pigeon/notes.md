# Pigeon and Peregrine: design notes

Owner, 2026-12-22: "pigeon and peregrine need an overhaul, keep the concept but fix the art and any gameplay issues you see, they should be funny".
Owner, 2026-12-23, on the first rebuild (an inked cartoon with heart boxers): "Don't like the boxers or the new aesthetic. Closer in look to original".
Owner, 2026-12-23, on the painted version: "it moves a bit too fast, hard to control and the human targets for the pigeon could move more natural instead of pacing around and be more variety of reaction and anger, humor etc".

## Look
The original's own hand-painted sunset city, used far more fully: the first HTML version had only 4 of the project's paintings, this one has about 100
pieces (buildings, landmarks, street furniture, boats, trains, the painted pigeon and falcon, helmets). Cream title, amber buttons, dark navy panels, italic narrator, as before.
Not wanted: ink outlines, toy-like 3D, underwear jokes.

## Kept
Side-on one-lane flight. Pigeon: hold to climb, let go to drift down (it was tap to flap). Peregrine: tap to climb, hold the same button to dive, as it always was (owner, 2026-12-23: "you broke hold down space to dive"). Kevin the pigeon and his one natural weapon. The falcon whose sandwich he ate. The falcon's dive to get lunch back.
Five districts, combo ranks, the nature narrator, the newspaper, the pigeons' names, one shared program.

## Problems found in the first version, and what replaced them
| was | now |
|---|---|
| Peregrine: a dive only counted if `DIVE!` was showing on the frame it began, so perfect hits went "boop" | any fast contact counts, and the prompt is a real prediction |
| Peregrine: episode 1 ended after one catch, about five seconds | five to seven thieves, each eating your lunch as you chase |
| Pigeon: dropping also flapped, and fired 0.18 s late, so the ring was wrong | a separate drop control that fires at once; the ring is exact and turns gold on a hit |
| Pigeon: reaching home won the level even with no hits | points earn stars, and one star opens the next episode |
| one bump ended everything | three hits: ragged tail and plaster, then bandage and ragged wings, then over |
| no pause button on phones, no menu button on upright phones | pause button, menu and Arcade Shelf link on every screen |
| upright phones were half empty grey ground | sky, skyline and a painted foreground fill the screen |
| too fast (4.7 units a second), with kicks and gravity that overshot | a third slower (3.1), and everything that flies runs on one speed setting (the Speed button: relaxed, normal, lively); even rates of climb and glide instead of kicks |
| people slid back and forth on the spot | each has an errand: walk, stop, check a phone, eat, tie a shoe, remember something and turn back, jog on the spot, let the dog sniff |
| five reactions, mostly off screen before they started | 37 reactions and 13 couples, about 20 different ones a flight, a second camera that stays with the victim, bystanders who laugh or film |
| flat boxes for props and roofs, tiny still people, dark muddle behind the action | painted props, jointed people who walk and react, haze and light that lift the birds forward |

## Where the jokes live
- **In the picture first.** Anger: shaking a fist, chasing Kevin until out of breath, tripping mid-chase, stamping on their own hat, going red and whistling like a kettle, throwing a briefcase that comes back down on them, shadow boxing, ringing the police, a red card from the conductor. Comedy: standing perfectly still and then walking on, a slow handclap, a bow, a selfie, opening an umbrella too late, sniffing it ("it is NOT mayonnaise"), the lucky dance, fainting. Couples answer each other. Anger and comedy take turns. The dry cleaner's van says "thank you, pigeons". The bench says WET PAINT. The painter's sunset gets a second sun. A cat in a captain's hat runs a barge. Caught thieves float home under a pink umbrella. Percival wears a napkin and a helmet, and a bath towel as a cape if he flies through the washing.
- **Running gags:** Mayor Plumley's fourteenth statue; the number 9 bus; the Cat Cafe (birds eat free); "he regrets nothing"; Coo & Sons, Attorneys.
- **Word gets round.** On a long streak some people ahead already run with their hands over their heads.
- **The narrator is never in on it.** Dry, precise, slowly losing faith.
- The mess is white and silly, and nobody is hurt.

## Ideas not built
Episode-specific goals ("ruin three first dates"), helmets to choose, a two-player mode (one bombs, one dives).
