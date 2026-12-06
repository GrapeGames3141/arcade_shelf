# Staff Training: levels 7 to 18 (plan)

Status, 2026-12-06: **built.** All twelve are in the game as lessons 7-18 (Everyday Life 7-12, Company 13-15, Holidays 16-18: Thanksgiving, then the tree, then the vacation finale), between Basic Training and the Advanced Course. Names in code: gifts, bathroom, wfh, couch, disc, vet, dog, niece, greg, bird, tree, vacation. Details that changed while building are in `AGENTS.md` ("Lessons 7-18"). Not pushed: the owner plays first.

The six existing lessons become Chapter 1. The twelve new ones form three more chapters.

## Order

| # | Chapter | Lesson | Day and time | New cast | Main new systems |
|---|---|---|---|---|---|
| 1-6 | Basic Training | (existing) | | | |
| 7 | Everyday Life | A Gift For Staff | Sat 10:00-11:30 AM | | carry in mouth |
| 8 | Everyday Life | The Bathroom Door Stays Open | Weekday 7:00-8:30 AM | | toilet-paper unroll |
| 9 | Everyday Life | Staff Meetings Need A Chair | Weekday 10:00-11:30 AM | (Greg on video) | webcam framing |
| 10 | Everyday Life | The Couch Was Always Yours | Sat 1:00-2:30 PM | | scene variants, house rule |
| 11 | Everyday Life | The Disc (vacuum boss) | Sun 11:00 AM-12:30 PM | robot vacuum | robot entity, ride |
| 12 | Everyday Life | The Carrier (vet day) | Tue 8:00-9:00 AM | | hiding, search, treat lure, wriggle |
| 13 | Company | The Houseguest (dog-sitting) | Sat 4:00-5:30 PM | Waffles the dog, Priya at the end | N characters, dog, blame |
| 14 | Company | The Small Human (niece) | Sat 12:00-2:00 PM | Junie, 6 | child character, energy and nap |
| 15 | Company | Not A Cat Person | Fri 7:00-8:30 PM | Greg | attention meter (aloof) |
| 16 | Holidays | The Bird (Thanksgiving) | Thu 2:00-4:00 PM | Grandma Rose, Grandpa Lou | under-table begging, guarded counter |
| 17 | Holidays | The Indoor Tree (Christmas) | Sat 6:00-7:30 PM | | climbable tree, ornaments |
| 18 | Holidays | Staff Do Not Take Vacations (finale) | Dec 23, 6:00-8:40 AM | taxi (offscreen) | departure tasks, clock events |

Each chapter ends with its own certificate page; the finale ends with the Advanced Diploma. Lesson length stays about 3 to 3.5 minutes (`(end - start) / rate`).

## Shared systems (build once, before the lessons that need them)

| id | System | What it does | Used by |
|---|---|---|---|
| S1 | Carry in mouth | `CAT.carry`; context PICK UP / DROP on items flagged `carry`; item drawn at the mouth; staff react to what you carry ("is that my SOCK?"). Dropping places the item on the floor or on the platform below. | 7, 16, 17, 18 |
| S2 | More than two characters | Generalize `HUM` into actors with a `kind`: staff, guest, child, dog, robot. `partner()` only pairs Marcus and Dana. HUD: full chips for staff, a slim one-bar chip for each visitor. Only staff retaliate; guests complain to staff instead. New looks: Greg, Junie, Rose, Lou, Priya. | 13-16 |
| S3 | Dog | Quadruped built from the cat rig scaled about 1.9x (floppy ears, big wagging tail, tongue). States: follow staff, play-bow at the cat, bark, fetch a shoe, nap in your sun spot, eat any food left out, sad face when scolded. Bark and pant sounds. | 13 |
| S4 | Blame | When something falls or breaks, each witness decides who did it: saw the cat means the cat; otherwise the nearest suspect within 3 m or in the same room gets blamed ("WAFFLES!"). A blamed suspect gets scolded; the scolding staff then feels guilty and gives the suspect a treat. | 13 (also Junie in 14 and Lou in 16 as suspects) |
| S5 | Webcam framing | Each laptop has a camera cone (position, direction, field of view, range). Cat inside the cone during a call means ON CAMERA, with a HUD tag and the call's reaction lines. Lesson 3's meeting gag can move onto it later. | 9 |
| S6 | Scene variants per lesson | `LESSON.scene` flags read by `buildWorld()`, which then rebuilds the static set, `FURN` and the nav grid at lesson start. Variants: new beige couch in plastic, Dana's laptop at the table, toilet-paper roll, toy basket, dog bed and bowl, extended dining table with extra chairs, Christmas tree and presents, suitcases on the bed, cat carrier. | 7-18 |
| S7 | Robot vacuum | Small disc that sweeps each room in lanes on the nav grid, docks, and makes a hum. Pushes floor items, nudges shoes, can get stuck under the sofa (needs a sofa clearance box). A moving platform the cat can ride. Bumping the cat spooks it (dignity -6). | 11 |
| S8 | Hiding and search | Hide spots with a cover value and how to reach them (under the bed, laundry basket, top of the bookshelf, top of the fridge via the counter, bathtub, the box, cat-tree top). A detection meter per searcher, built on `humanSees` times cover. Noise (meow, a hard landing) reveals you. Search plans visit spots, crouch to look, and call out to each other. | 12 (also hiding from Junie in 14) |
| S9 | Treat-bag lure ("pspsps") | A staff action that pulls the cat's input toward them unless you push against it. Giving in costs dignity and, in lesson 12, gets you caught. | 12, 14 |
| S10 | Attention meter (aloof) | Per character "guard" that rises with attention (approaching, staring, meowing, facing them) and falls with indifference (within 2 m but facing away, loafing, grooming). Cats always pick the person ignoring them. | 15 (and Junie's chase interest in 14) |
| S11 | Climbable tree | Tree as stacked platform rings with sway; ornaments as props on slots; one big tipping set piece, after which the staff stand it up again. Twinkling point lights. | 17 |
| S12 | Clock events | `LESSON.events: [{ at: '8:30', f }]` on `baseLesson`, for timed beats (calls start and end, bathroom trips, cooking phases, the taxi). | 8, 9, 12, 16, 18 |
| S13 | Chapters in the menu | Table of contents grouped by chapter and collapsible on phones; a certificate page per chapter; save keys unchanged (grades stay keyed by lesson id). | all |
| S14 | Wriggle escape | When held, mash JUMP to squirm free; each squirm costs the holder patience. | 12 (carrier), 14 (baby hold) |
| S15 | Sounds | Dog bark and pant, vacuum hum, kid voice (higher blips), sneeze, taxi honk, plastic crinkle, toilet-paper unroll, ornament jingle, doorbell. | various |

## Lessons

Each lesson gets two objectives to pass, three extra credits, a manual rule and tips, a win and a fail line, and a scripted bot in `test/shot.py lessons` like the first six.

### 7. A Gift For Staff
- **Setup:** Saturday morning. Marcus reads on the sofa, later puts his shoes on for the mail and has coffee at the island. Dana works at the desk, later naps on the bed. A toy mouse is stuck under the sofa (bat it out first). A toy basket by the cat tree.
- **Rule:** "Staff cannot hunt. Provide for them. They will scream with gratitude."
- **Play:** carry the mouse (S1) and leave it on a gift spot: inside a shoe on the rack, on a pillow, in Marcus's coffee mug, on Dana's keyboard. When staff find it, their reaction is rated (shoe on foot: loud; mug mid-sip: SCREAM; pillow at nap time: loud and sleepy). The finder returns the mouse to the toy basket, so you fetch it again. Gift spots glow while you carry.
- **Pass:** 3 gifts found; one reaction rated SCREAM.
- **Extra credit:** a gift in the coffee mug; a gift found by both at once; a gift that gets you thanked ("...thank you?").

### 8. The Bathroom Door Stays Open
- **Setup:** weekday morning rush. Each staff member makes two timed bathroom trips (teeth, shower) and closes the door behind them (S12).
- **Rule:** "A closed bathroom door hides something. Staff must be supervised."
- **Play:** paw or yowl at the occupied door. The occupant can't come to the door mid-shower, so they shout for the other one to "get your cat", which is the opening. Each give-in trains that person; after two, they stop closing it ("I don't even close it anymore"). The toilet-paper roll unrolls a strip across the floor with each swat, and staff roll it back (a fetch loop).
- **Pass:** both staff stop closing the door; unroll the whole roll ("the closing argument").
- **Extra credit:** sit in the sink while it's in use; get the tap turned on for you to drink; be in the room for Dana's whole shower without getting wet.

### 9. Staff Meetings Need A Chair
- **Setup:** both working from home on video calls. Marcus at the desk, Dana at the dining table on her own laptop. Calls start and end on the clock, with short breaks between (S12).
- **Rule:** "Every meeting needs someone in charge. Sit where the camera can see you."
- **Play:** each laptop has a camera cone (S5). On a call, staff can't get up or retaliate, so patience drains instead, and consequences wait for the break. Walking on a keyboard mutes or unmutes them.
- **Pass:** appear on camera in both calls; get both of them to say "sorry, that's my cat".
- **Extra credit:** mute Dana while she's presenting; be on both calls within 10 seconds; get Greg (on Marcus's call) to ask your name, which sets up lesson 15.

### 10. The Couch Was Always Yours
- **Setup:** delivery day. The old yellow sofa is gone and a beige one, still half in plastic, has arrived (S6). The staff announce a new rule: NO CAT ON THE COUCH.
- **Rule:** "Furniture rules are drafts. You are the editor."
- **Play:** the rule has a strength per staff member, treated like resolve. Each time they lift you off, it hardens a little. Persistence, charm and claiming a lap while they sit on it soften it. Breaking the rule means a staff member lays down "the cat blanket". The plastic wrap crinkles, and staff find it funny (guilt).
- **Pass:** the cat blanket goes down; nap on the couch for 15 seconds.
- **Extra credit:** crinkle the plastic 5 times; one staff member keeps you on their lap while the other says "we SAID no cat on the couch" ("I know."); never get lifted off by Dana.

### 11. The Disc
- **Setup:** Sunday chores. Marcus starts the new robot vacuum ("the Disc") and does dishes; Dana is on the sofa.
- **Rule:** "The Disc is not a pet. The Disc is staff. Staff can be trained."
- **Play:** boss in three phases. First, avoid it (a bump spooks you, dignity -6) and watch its lanes. Second, SWAT THE DISC to turn it, and steer it into shoes, the tipped plant and dropped items. Third, jump on while it's slow or docked and ride it (S7); staff film you (guilt).
- **Pass:** make the Disc knock over 3 things; ride it for 10 seconds.
- **Extra credit:** get it stuck under the sofa so staff have to fish it out; get the staff to name it ("Mr. Disc"); Dana films you riding it ("this is going on the internet").

### 12. The Carrier
- **Setup:** the carrier is out. The vet appointment is at 9:15; if you're not in the carrier by 8:55, they're late and reschedule. A stealth lesson (S8).
- **Rule:** "The carrier is a myth. Do not be found inside the myth."
- **Play:** staff split up and search room by room, calling out to each other ("Check under the bed." "I checked under the bed."), which tells you where they'll look next. Move after they've checked a spot. Dana uses the treat bag (S9). If caught, you're carried to the carrier and can squirm free once (S14); a second catch fails the lesson.
- **Pass:** still free at 8:55; never shut inside the carrier.
- **Extra credit:** never come to the treat bag; make them search the same spot 3 times; be found at the end asleep on top of the fridge.
- **Win:** "They rescheduled for Thursday. You have two days to prepare." No vet visit is shown.

### 13. The Houseguest
- **Setup:** dog-sitting Waffles, a friend's golden retriever, for the weekend (S2, S3). Marcus adores him; Dana is a cat person. His bed and bowl are by the front door.
- **Rule:** "A dog in the house is not a threat. A dog in the house is an alibi."
- **Play:** Waffles is relentlessly happy. He follows the staff, play-bows at you, barks at the door, steals shoes, eats any food left out, and sometimes knocks things over with his tail (free blame). Blame (S4): break something out of sight with Waffles nearby and he gets scolded, does his sad face, and then gets a treat, so the dog always wins. A blamed dog may be sent to time-out in the bathroom.
- **Pass:** get Waffles blamed 3 times; eat from his bowl.
- **Extra credit:** sleep in his bed for 8 seconds; get him shut in the bathroom; never get blamed yourself.
- **Ending:** his owner Priya picks him up. "Was he good?" Marcus: "He was perfect." Dana looks at you.

### 14. The Small Human
- **Setup:** Dana's niece Junie, 6, is visiting for the afternoon and wants to hold you. A lot. A smaller human rig (scale about 0.62) with its own run, crouch, carry and nap poses. Dana supervises ("Gentle hands!"); Marcus plays a board game with her for part of the time.
- **Rule:** "The small human cannot be trained. It can only be outlasted. Also it has snacks."
- **Play:** Junie chases at about 1.6 m/s calling "Kitty!". If she catches you on the floor, she carries you like a baby until you squirm free (S14) or Dana says "put him down gently". She has an energy meter that drains as she runs; at zero she falls asleep on the sofa and the staff put a blanket on her. She gives in instantly (very low resolve), so meowing at her gets crackers, but sharing makes her chase you more. High places and hide spots (S8) are safe. MISCHIEF never offers swiping at her; toward Junie it's only hide, run or stare.
- **Pass:** get her to share her snack; she falls asleep.
- **Extra credit:** never get carried; curl up on her while she naps; get her to open the treat drawer ("Auntie Dana says those are for special").
- **Ending:** "She asked if she can come back tomorrow. You have filed a complaint."

### 15. Not A Cat Person
- **Setup:** dinner with Greg, Marcus's coworker (the one from the meeting gag): "I'm allergic. And honestly? Not a cat person." The staff are mortified and try to keep you away from him.
- **Rule:** "Every room contains one person who does not want you. That is your person."
- **Play:** Greg's guard meter (S10) rises when you approach, stare or meow at him, and falls when you're near him but ignoring him (back turned, loafing, grooming). He sneezes when you're close. The staff may carry you to the bedroom and shut the door, so earn your way back out.
- **Pass:** loaf on Greg's lap for 10 seconds; Greg pets you without being asked.
- **Extra credit:** Greg asks for a photo with you; a staff member tries to remove you and Greg says "No, he's fine"; 10 sneezes.
- **Ending:** "Greg has adopted two cats. He sends photos. Daily."

### 16. The Bird
- **Setup:** Thanksgiving. Guests: Grandma Rose (strict, watches the counter and scolds anyone who feeds you) and Grandpa Lou (the weak relative, sneaks scraps). Three phases on the clock (S12): cooking, with the turkey resting on the counter and a rotating guard; dinner at the extended table (S6); dessert. Junie could return for a callback (open question).
- **Rule:** "Some staff are family. Family is weaker."
- **Play:** under the table you are hidden from most people. Charm offers BEG at each pair of knees; Lou gives scraps once his guilt is up, which sets off Rose ("Lou! Don't feed the cat!"). When the counter is unguarded, MISCHIEF offers STEAL DRUMSTICK (S1); then run, and everyone chases.
- **Pass:** 3 scraps from under the table; steal from the turkey.
- **Extra credit:** a scrap from every person at the table; sit in an empty chair during dinner; knock over the gravy boat.
- **Ending:** "Grandpa Lou has been banned from the kitchen. He winked at you."

### 17. The Indoor Tree
- **Setup:** the Saturday after Thanksgiving, evening. A Christmas tree goes up in the living room corner. Staff carry ornament boxes and hang ornaments on slots; lights twinkle (S11).
- **Rule:** "Staff have brought a tree indoors and hung toys on it. This is clearly for you."
- **Play:** bat ornaments off; staff hang them back (the fetch loop from lesson 5). Most are shatterproof; two glass heirlooms from Dana's grandmother are a big patience hit if broken. Climb the tree from the inside, level by level; at the top it sways. Once per lesson the whole tree can tip over, and the staff stand it back up.
- **Pass:** knock 8 ornaments off; reach the top of the tree and stay 8 seconds.
- **Extra credit:** tip the whole tree over; nap under the tree among the presents; get inside a present box.
- **Ending:** "The tree now stands in the bathtub. It is safer there. For it."

### 18. Staff Do Not Take Vacations (finale)
- **Setup:** December 23rd. The taxi to the airport comes at 8:30, honks, waits five minutes and leaves at 8:35 (S12). Two suitcases are open on the bed; passports are on the dresser; a cat-sitter's note is on the fridge.
- **Rule:** "Staff occasionally attempt to leave. Staff do not take vacations."
- **Play:** each staff member has a list of departure tasks (pack, find passports, lock up). You add tasks: sit in a suitcase so they have to lift you out, carry socks back out of it (S1), hide a passport under the fridge or the sofa, trip them while they carry a suitcase, zoom to distract.
- **Pass:** they miss the taxi; hide a passport.
- **Extra credit:** they find you packed inside a suitcase; both search for the passport at once; one of them says "Maybe we should just stay home."
- **Ending:** "They have cancelled. They are staying home for the holidays. With you. As it should be." Then the Advanced Diploma.

## Build phases

1. **Engine prep** (touches existing files, so coordinate with whoever else is editing): S2 actors, S6 scene variants, S12 clock events, S13 chapters, S1 carry. Re-run all six existing lesson bots afterwards; nothing about lessons 1-6 should change.
2. **Chapter 2:** lessons 7-10, then 11 (S7), then 12 (S8, S9, S14).
3. **Chapter 3:** 13 (S3, S4), 14 (child rig, S10), 15.
4. **Chapter 4:** 16, 17 (S11), 18.

Each lesson is checked headless like the first six: a scripted bot that passes it, the random-input fuzz, a phone-sized run, and balance tuned from the bot's timings (lesson 2 needed easing after the owner played it, so aim easier rather than harder). The owner plays each chapter before anything is pushed.

## File plan (to keep merges small)

- New files, sorted into the build order: `25-scenes.js` (scene variants, new props and furniture), `45-actors.js` (dog, child, guests, vacuum), `55-systems.js` (carry, blame, hiding, lure, attention meter, webcam, wriggle), `61-lessons-everyday.js`, `62-lessons-company.js`, `63-lessons-holidays.js` (each pushes onto `LESSONS`).
- Small hooks in existing files: `20-world.js` (`buildWorld` reads scene flags; rebuild of `FURN`, the static set and the nav grid), `40-humans.js` (looks table, child scale, `partner()`), `50-sim.js` (iterate all actors, blame hook in `propLanded`, carry in `buildContext`), `60-lessons.js` (`baseLesson` gains `events` and `scene`), `70-audio.js` (new sounds), `90-main.js` (chapters menu, N chips, chapter certificates, actors in `buildScene` and `ST.state`), `shell.html` and `style.css` (chapter TOC, slim chips).
- Expected size: about 236 KB now, roughly 380 KB with all twelve.

## Open questions for the owner

- Chapters unlock in order, or all four open from the start?
- Names: Waffles (dog), Priya (his owner), Junie (niece), Greg, Grandma Rose, Grandpa Lou. Keep or change?
- Should Junie come back for Thanksgiving?
- Finale: they stay home (as planned), or they take the cat with them?
