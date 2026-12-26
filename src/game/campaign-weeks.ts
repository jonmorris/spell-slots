import { step, type CampaignPlan } from './campaign-kinds'

/* Week-long plans: 7 days, one small job a day, each with how to do it and a smaller version.
   They are drafts, to be changed freely, but an id in use stays. */

export const HOME_WEEKS: CampaignPlan[] = [
  {
    id: 'house-reset', kind: 'plan', name: 'House reset',
    about: 'For when the whole place has gotten away from you.',
    days: [
      [step('take-trash', 'Take out all the trash and recycling', 'Carry one big bag from room to room and empty every bin into it. Put in fresh bags.', 'Empty the fullest one')],
      [step('wash-dish', 'Wash every dish and clear the sink', 'Collect cups from every room first. Soak the worst ones while you do the rest.', 'Wash what you need tomorrow')],
      [step('do-laundry', 'Do the laundry that’s piled up', 'Start with what you’ll wear this week. Set a timer so a load never sits wet.', 'Do one load')],
      [step('clear-floors', 'Clear the floors and put things back', 'Take a basket around. Pick up everything that isn’t furniture, then put it away one room at a time.', 'Clear one room')],
      [step('clean-bathroom', 'Clean the bathroom', 'Spray the shower, sink and toilet, wait 10 minutes, then wipe them in that order. Never mix bleach with another cleaner.', 'Clean the sink and toilet')],
      [step('vacuum-sweep', 'Vacuum or sweep the rooms you use', 'Start in the far corner of each room and work back to the door.', 'Do the busiest one')],
      [step('change-sheets', 'Change the sheets and go to bed on time', 'Strip the bed in the morning, so clean sheets are ready by night.', 'Change the pillowcases')],
    ],
  },
  {
    id: 'kitchen-reset', kind: 'plan', name: 'Kitchen reset',
    about: 'A kitchen that’s easy to cook in again.',
    days: [
      [step('empty-sink', 'Empty the sink and the dish rack', 'Put away what’s dry, wash what’s left, and scrub the sink.', 'Empty the rack')],
      [step('clear-wipe', 'Clear and wipe every counter', 'Work from one end to the other. Move things, wipe under them, and put back only what you use daily.', 'Do one counter')],
      [step('clean-stove', 'Clean the stove top', 'Let it cool. Lift off the grates or rings and soak them in hot soapy water. Wipe the top, wait, and wipe again.', 'Wipe around the burners')],
      [step('clear-fridge', 'Clear out the fridge', 'Take out one shelf at a time, throw out old food, and wipe the shelf.', 'Do the worst shelf')],
      [step('clean-microwave', 'Clean the microwave and small appliances', 'Microwave a bowl of water with lemon for 3 minutes, wait 2 more, then wipe. Unplug the toaster and shake out the crumbs.', 'Do the microwave')],
      [step('sort-pantry', 'Sort the pantry shelf you use most', 'Take everything off and wipe. Put back the oldest food in front, and the same kinds together.', 'Do half the shelf')],
      [step('sweep-mop', 'Sweep and mop the floor', 'Sweep first, along the edges too. Mop from the far corner to the door.', 'Wipe up the spots')],
    ],
  },
  {
    id: 'bathroom-reset', kind: 'plan', name: 'Bathroom reset',
    about: 'From grim to fresh, a corner at a time. Keep a window open or the fan on.',
    days: [
      [step('take-dont', 'Take out what you don’t use', 'Empty bottles, old razors, expired sunscreen and dried-out makeup all go.', 'Do the shower')],
      [step('clean-toilet', 'Clean the toilet, inside and out', 'Cleaner in the bowl first. Wipe from the tank down, then scrub and flush. Use one cleaner at a time, and never mix bleach with anything else.', 'Clean the bowl')],
      [step('scrub-shower', 'Scrub the shower or bath', 'Spray from the top down, wait 10 minutes, scrub and rinse.', 'Spray it and rinse it')],
      [step('clean-grout', 'Clean the grout and corners', 'Use an old toothbrush with baking soda and water. Do the worst strip first.', 'Do one strip')],
      [step('clean-sink', 'Clean the sink, tap and mirror', 'Scrub around the base of the tap with the toothbrush. Do the mirror last.', 'Do the mirror')],
      [step('wash-towels', 'Wash the towels, bath mat and shower curtain', 'Check the labels. Hang the curtain back up damp and let it dry open.', 'Wash the towels')],
      [step('wash-floor', 'Wash the floor and put out fresh towels', 'Vacuum up hair first, then wipe the floor from the far corner out.', 'Put out fresh towels')],
    ],
  },
  {
    id: 'bedroom-reset', kind: 'plan', name: 'Bedroom reset',
    about: 'A room you want to go to sleep in.',
    days: [
      [step('pick-everything', 'Pick up everything on the floor', 'Clothes to the wash or closet, dishes to the kitchen, the rest in one basket to put away.', 'Clear a path to the bed')],
      [step('wash-bedding', 'Wash the bedding, blankets too', 'Do the sheets first. Check the label before you wash a comforter.', 'Change the pillowcases')],
      [step('clear-nightstand', 'Clear the nightstand', 'Empty it, wipe it, and keep a lamp, a book and a glass of water.', 'Clear the top')],
      [step('clear-dresser', 'Clear the dresser top', 'Everything comes off. Jewelry, coins and receipts each get one small dish or go.', 'Clear half')],
      [step('clean-under', 'Clean under the bed', 'Pull everything out and vacuum. Put back only what you’ve used this year.', 'Do one side')],
      [step('dust-vacuum', 'Dust and vacuum', 'Dust the lamp, the headboard and the shelves, then vacuum toward the door.', 'Vacuum around the bed')],
      [step('make-bed', 'Make the bed and set up the evening', 'Make the bed when you get up. Tonight, dim the lights and charge your phone in another room.', 'Make the bed')],
    ],
  },
  {
    id: 'closet-reset', kind: 'plan', name: 'Closet reset',
    about: 'Everything in it fits, and you can see all of it.',
    days: [
      [step('clear-closet', 'Clear the closet floor and the pile on the chair', 'Hang it, wash it or put it in a bag to give away.', 'Do the chair')],
      [step('go-through', 'Go through your tops', 'Take them all out. Keep what fits today and what you’d wear this week.', 'Do 10')],
      [step('go-through-bottoms', 'Go through your bottoms and dresses', 'Try on anything you haven’t worn this season. If you take it off right away, let it go.', 'Try on 3')],
      [step('go-through-shoes', 'Go through shoes, bags and coats', 'Check the pockets. Anything that hurts, leaks or is worn out goes.', 'Do the shoes')],
      [step('put-back', 'Put it all back in order', 'Hang the same kinds together, light to dark. Put what you wear most at eye level.', 'Do one section')],
      [step('mend-clean', 'Mend or clean what needs it', 'Sew on one button, treat one stain, or drop something at a tailor. Anything you still don’t want to fix can go.', 'Do one thing')],
      [step('drop-off', 'Drop off the bag and lay out tomorrow’s clothes', 'Search your map for “clothing donation”.', 'Put the bag by the door')],
    ],
  },
  {
    id: 'spring-cleaning', kind: 'plan', name: 'Spring cleaning',
    about: 'The once-a-year jobs, one each day.',
    days: [
      [step('wash-windows', 'Wash the windows you look out of most', 'Use a drop of dish soap in warm water. Wipe, dry with a clean cloth, and leave them open for a while.', 'Wash one')],
      [step('put-away', 'Put away winter clothes and fill a bag to give away', 'Wash them first. Anything you didn’t wear all winter goes in the bag.', 'Do the coats')],
      [step('empty-wipe', 'Empty and wipe out the fridge', 'Everything out, warm soapy water, drawers in the sink, then food back in by date.', 'Do 2 shelves')],
      [step('move-furniture', 'Move the furniture in one room and clean behind it', 'Take the drawers out of heavy pieces first. Slide, vacuum, wipe the baseboard and slide back.', 'Move one piece')],
      [step('wash-blankets', 'Wash the blankets, cushions or curtains', 'Check the labels. Dry them outside if you can.', 'Wash one of them')],
      [step('sweep-front', 'Sweep the front step, balcony or porch', 'Sweep, shake out the mat and wipe the front door.', 'Shake out the doormat')],
      [step('bring-flowers', 'Bring in flowers or a plant, and drop off the bag to give away', 'Supermarket flowers count. Cut the ends and change the water in 2 days.', 'Do one of the two')],
    ],
  },
]

export const OTHER_WEEKS: CampaignPlan[] = [
  {
    id: 'more-vegetables', kind: 'plan', name: 'More vegetables',
    about: 'One more a day, added to food you already eat. Nothing is taken away. Frozen and canned count.',
    days: [
      [step('buy-3', 'Buy 3 vegetables you like and a bag of frozen ones', 'Carrots, cherry tomatoes, cucumber and frozen peas are all easy to start with.', 'Buy one')],
      [step('add-vegetable', 'Add a vegetable to breakfast', 'Put spinach in eggs, tomato on toast, or have a few cherry tomatoes on the side.', 'Have a bite of one')],
      [step('have-vegetable', 'Have a vegetable with lunch', 'Put cucumber in the sandwich, or eat a carrot next to it.', 'Add it to one bite')],
      [step('add-handful', 'Add a handful of vegetables to dinner', 'Stir frozen peas or spinach into pasta, soup or rice for the last 3 minutes.', 'Add a spoonful')],
      [step('snack-vegetable', 'Snack on a vegetable', 'Slice a pepper or a cucumber, with hummus or any dip. Keep it at the front of the fridge.', 'Have a few slices')],
      [step('roast-tray', 'Roast a tray of vegetables', 'Cut them up, toss with oil and salt, and roast at 425°F for 30 minutes. Keep the rest for tomorrow.', 'Roast one kind')],
      [step('have-vegetable-lunch', 'Have a vegetable with lunch and with dinner', 'Use what’s left of the tray. If this week was easy, keep “Eat vegetables with lunch and dinner” as a spell.', 'Have one with dinner')],
    ],
  },
  {
    id: 'summer-slowdown', kind: 'plan', name: 'Summer slowdown',
    about: 'A week of taking it easy on purpose. It goes well with rest days.',
    days: [
      [step('eat-meal', 'Eat a meal outside', 'A step, a park bench or a blanket is fine. Takeout counts.', 'Have a cold drink outside')],
      [step('finish-work', 'Finish work on time and leave it there', 'Set an alarm for 15 minutes before. Write down where you stopped, then close everything.', 'Turn off work notifications for the evening')],
      [step('read-something', 'Read something fun for 30 minutes', 'Pick something you’d take to a beach. Sit somewhere other than usual.', 'Read 10 pages')],
      [step('go-somewhere', 'Go somewhere with water', 'A pool, a lake, a fountain or a sprinkler. Put your feet in.', 'Take a long cool shower')],
      [step('make-dinner', 'Make a dinner that needs no cooking', 'Bread, cheese, tomatoes, fruit and something cold to drink.', 'Have ice cream')],
      [step('stay-until', 'Stay out until the sun goes down', 'Look up the time of sunset, and be outside 20 minutes before.', 'Watch it from a window')],
      [step('spend-morning', 'Spend a morning with no plans', 'Set no alarm. Do whatever you feel like next, one thing at a time.', 'Spend an hour with none')],
    ],
  },
  {
    id: 'smell-the-roses', kind: 'plan', name: 'Stop and smell the roses',
    about: '7 small ways to notice what’s already around you.',
    days: [
      [step('find-something', 'Find something in bloom and smell it', 'Walk past a garden, a park or a flower stand. In winter, try a plant shop.', 'Look up at the trees')],
      [step('eat-meal', 'Eat one meal slowly, with nothing else going on', 'Screens away. Put the fork down between bites, and notice what each part tastes like.', 'Do it for the first 5 bites')],
      [step('take-walk', 'Take a walk and photograph 5 things you like', 'Look for a color, a shape, a shadow, something old and something funny.', 'Photograph one')],
      [step('sit-outside', 'Sit outside for 10 minutes and count the sounds you hear', 'Set a timer and close your eyes. Try for 8.', 'Listen at a window')],
      [step('listen-favorite', 'Listen to a favorite song and do nothing else', 'Use headphones if you have them, and lie down. Follow one instrument the whole way through.', 'Listen to half of it')],
      [step('watch-sun', 'Watch the sun rise or set', 'Look up the time, and get there 10 minutes early. Look at the sky around the sun, not at the sun.', 'Look at the sky for a minute')],
      [step('go-back', 'Go back to the best moment of the week, or write it down', 'Look through your photos from day 3 to help you remember.', 'Tell someone about it')],
    ],
  },
  {
    id: 'grateful-week', kind: 'plan', name: 'A grateful week',
    about: 'A few lines a day, about something different each time.',
    days: [
      [step('write-down', 'Write down 3 good things from today', 'Small is fine: good coffee, a green light, a dry walk. Add why each was good.', 'Write one')],
      [step('write-about', 'Write about someone who helped you', 'Say what they did, and what would have been different without them.', 'Write their name and what they did')],
      [step('thank-someone', 'Thank someone and say exactly what for', 'Try: “Thank you for ___. It helped because ___.” A text is fine.', 'Send a short text')],
      [step('write-about-something', 'Write about something ordinary you’d miss', 'Think of your street, your kitchen or your morning, and imagine moving away.', 'Name it')],
      [step('write-about-something-body', 'Write about something your body let you do today', 'It might have carried shopping, hugged someone or tasted lunch.', 'Write one line')],
      [step('write-about-something-hard', 'Write about something hard that taught you something', 'Pick something that’s over, not something you’re in the middle of. Finish this: “Now I know…”', 'Write one line')],
      [step('read-week', 'Read the week back and keep your favorite where you’ll see it', 'Copy it onto a note for the fridge or the bathroom mirror.', 'Read it back')],
    ],
  },
  {
    id: 'budget-week', kind: 'plan', name: 'Budget week',
    about: 'From no budget to a simple one in 7 days.',
    days: [
      [step('write-down', 'Write down what you bring home each month', 'Look for your pay in your bank app. If it changes, use the lowest of the last 3 months.', 'Look up your last payment')],
      [step('list-fixed', 'List your fixed costs', 'These cost about the same every month: rent, power, phone, insurance, loans. Add them up.', 'List the biggest 3')],
      [step('add-spent', 'Add up what you spent on food last month', 'Search your bank app for each store, restaurant and delivery app.', 'Add up last week')],
      [step('add-everything', 'Add up everything else you spent last month', 'Sort it into getting around, fun, and all the rest.', 'Look through it without adding')],
      [step('cancel-cut', 'Cancel or cut one cost', 'Start with a subscription you haven’t used this month. It’s usually under “account” or “billing”.', 'Pick which one')],
      [step('give-category', 'Give every category an amount for next month', 'Start from what you really spent. Take the fixed costs off your pay, then share out what’s left between food, getting around, fun and savings.', 'Do food and fun')],
      [step('choose-day', 'Choose a day each week to check your budget', 'Put 15 minutes in your calendar. Compare what you’ve spent with each amount, and move money between them if you need to.', 'Set a reminder for the first one')],
    ],
  },
  {
    id: 'sleep-reset', kind: 'plan', name: 'Sleep reset',
    about: 'For after travel, a busy stretch or too many late nights.',
    days: [
      [step('set-time', 'Set one time to get up all week', 'Use the time you need on a work day. Put the alarm where you have to stand up to reach it.', 'Set it for tomorrow')],
      [step('go-outside', 'Go outside within an hour of getting up', 'Stay out for 10 minutes, even if it’s cloudy.', 'Open the curtains')],
      [step('no-caffeine', 'No caffeine after lunch', 'Coffee, most tea, cola and energy drinks all count.', 'Have one less cup')],
      [step('charge-phone', 'Charge your phone outside the bedroom', 'Plug it in where you’ll be in the morning, with the ringer up if someone may need you.', 'Charge it across the room')],
      [step('get-room', 'Get your room dark, cool and tidy', 'Close the curtains, turn the heat down and clear the floor by the bed.', 'Do one of the three')],
      [step('no-screens', 'No screens for the last 30 minutes before bed', 'Wash up, lay out clothes and read on paper.', 'No screens for the last 10')],
      [step('go-bed', 'Go to bed on time', 'Count back 8 hours from when you get up. Start getting ready 30 minutes before that.', 'Go 15 minutes earlier than last night')],
    ],
  },
]
