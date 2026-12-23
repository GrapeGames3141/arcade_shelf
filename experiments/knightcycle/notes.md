# Knightcycle: plan

Tagline: Pedal to the Medieval.
Folder: `E:\html games\experiments\knightcycle\` (prototype, so not in the arcade or the Pages build until the owner says so).
Main file: `knightcycle.html`, one self-contained file. Test API `window.KN`.

## The owner's words (2026-12-22)
"jousting on a bicycle with a broom, not sure how the mechanics would work, needs to be playable on phone, maybe trash can lid for a shield, mostly a game of timing". Name picked from their own suggestion: "how about like Knightcycle or some play on those words", then "knightcycle it is".

## The question the prototype answers
Is the last second of a pass readable and fun on a phone?

## The joke is the mechanic
Broom in one hand, trash can lid in the other, so nobody is holding the handlebars.

## One pass (about 5 seconds)
- Side view. Two bikes pedal themselves toward each other down a cul-de-sac. The camera pushes in as the gap closes.
- Broom (right thumb): starts pointing at the sky. Hold and it tips down at its own heavy pace through head, chest and front wheel. Let go to lock it.
  - Started too late: still aiming at the clouds, sails over.
  - Held too long: digs into the road and pole-vaults you off the bike.
- Lid (left thumb): tap for a high guard, swipe down for a low guard. It stays up only for a moment. Good timing is a big CLANG that shakes the other rider. Too early and it is already dropping when the broom arrives.
- The read: both riders can see the other broom sinking. Locking early is safe but easy to block; locking late is hard to read but risks the road.

## Wobble instead of health
- Hits, blocks and using the lid add wobble. It carries over between passes, with a little recovery at the turnaround.
- A wobbly bike makes your own broom bob, so aiming gets harder the closer you are to falling.
- Head: most wobble, easiest to miss. Chest: safe, medium. Front wheel: small wobble, but on an already wobbly rider it sends them over the handlebars.
- Whoever falls off loses the bout. Both can fall.

## Night
- Dark street with pools of streetlight. The other broom is a faint outline between lamps and clear under them.
- The last lamp stands where the riders meet, so there is always one clear look before the block.
- Neighbors on porches in bathrobes heckle and yell at everyone to go to bed.
- Your broom height and theirs must never depend on color alone, and your own broom is always clear.

## Opponents
1. Paper boy: fast, always aims high. (first build)
2. Grandma on a cruiser: slow; her basket dog grabs your broom if you aim at the chest.
3. Penny-farthing man: so tall that only his wheel is in reach.
4. Tandem: two brooms, two people arguing about where to aim.
Boss idea: Handlebarbarian. Player character's name: Sir Cycle.

## Phone rules
- Works held sideways and upright; try the controls beside the street as well as under it and use whichever draws the street bigger.
- Any touch on the right half is the broom and any touch on the left half is the lid; no small buttons to find. Both at once must work.
- A lost lift-off must never leave the broom stuck held (see the joystick note in `claude/project-rules.md`).
- Keyboard for the desktop: hold Space for the broom, F for lid high, D for lid low.
- Settings get in-page buttons (sound, difficulty). No URL flags for the player.
- First pass teaches by doing: slower, with a prompt at each step.

## Run 1 (12:30 am CT, Dec 23): done
One complete bout against the paper boy on one night street, with a practice pass, three difficulties, sound, every kind of fall, and a newspaper with a photo of the finish. File map, numbers and tests are in `AGENTS.md`.

Picks made without asking:
- The paper boy is Kevin, age 34, so nobody is hitting a child with a broom.
- Until the last second the screen is split, one panel per rider. In a single shot both would be tiny on a phone.
- A ring closes on you to show when to raise the lid, and drums count down to contact.
- Digging your broom into the road in the last 0.6 s throws you into Kevin and you both fall: a draw.
- A broom locked too early slowly sinks (tired arm), and locking late hits harder.
- Normal is meant to be kind: a clumsy first-timer stand-in wins about a third of the time, and about three in four on Easy.

## Run 2 (5:30 am CT, Dec 23): done
Fixed run 1's weakest part (the lid decided everything), then added Grandma Dot, Mr. Pennington, and Barb and Doug, each finished and tested in turn.

What changed in the rules: opponents now carry their lid high, low or hanging open before the clash, and you can see it. Aim where it isn't. Hitting the lid he is carrying does almost nothing, and he learns to cover the spot you keep hitting.

Picks made without asking:
- All four opponents are open from the start, picked by portrait on the title screen; a star marks the ones you've beaten, and a win offers the next one.
- Grandma doesn't get thrown. She floats down under an umbrella with the dog and says "Well played, dear."
- Dot carries a mop and Pennington an extending cobweb duster instead of brooms.
- Pennington's bike is taller than a real one, so that only his wheel is in reach. His lid hangs on a chain.
- Barb and Doug are the only people on the street in real helmets.
- The practice pass now teaches reading the lid. The ring shows whether a swing is coming high or low, and says "swipe down" the first few times.
- The boss idea (Handlebarbarian) is not built.

## First playtest (Dec 23)
The owner: "difficulty feels high, i was doign paper boy". Cause found: tapping when the ring closed was already too late, and so was tapping on the last drumbeat. Changes on Easy and Normal:
- The ring and the last drumbeat come earlier, and the lid stays up longer.
- Slower approach, his lid shows sooner, his swings settle sooner, his hits wobble you less and yours wobble him more.
- He doesn't guard on the first pass (first two on Easy), and Kevin swings only high for a while.
- The aim label turns gold and says "let go!" when it's a good spot, and warns in red when you're about to dig into the road, which now takes longer to throw you.
- Grandma's dog and Pennington's boots cover less and cost less.
- After a loss the newspaper offers the next easier level.
Hard is close to what it was.

## Checking the timing
- Rules in a part with no page code, so bots can play thousands of passes in Node.
- Bots: masher, always-early, always-late, and a human stand-in with about 250 ms reactions and imperfect choices. No single habit (always chest, always lid high, never lid) should win most bouts.
