// Everything the announcers can say. M is Marlo, E is Edie.
// {K} kid {C} color {V} place {W} points to win {N} rally length: recorded as whole sentences, one per value.
// {T} the team, {O} the other team, {S} the score: recorded on their own and spliced in. Only Marlo says those.
const LINES = {
  hello: [
    ['M:Hello, hello, hello! Welcome to {V}! I am Marlo!', 'E:And I am Edie. I was told there would be lemonade.'],
    ['M:Hi everybody! We are live at {V}, and I have had SO much juice!', 'E:I am Edie. I counted the juice. It was four.'],
    ['M:It is pickleball time at {V}!', 'E:I have to give this wagon back by five, so let us go.'],
    ['M:We are way up high in the announcer box!', 'E:It is a refrigerator box, Marlo.', 'M:A way up high refrigerator box!'],
  ],
  teamA: [['M:Here comes the first team! They are wearing {C}! It is {T}!'], ['M:Ooh, look at all that {C}! Everybody say hi to {T}!'], ['M:In the {C} shirts, give it up for {T}!']],
  teamB: [['M:And on the other side, wearing {C}, it is {T}!', 'E:They look rested. I do not trust it.'], ['M:They are playing against the kids in {C}! It is {T}!', 'E:I heard they practiced. On purpose.'], ['M:And who is that in the {C}? It is {T}!', 'E:I lost a shoe to that team once.']],
  pair: [['M:We have got {K}!'], ['M:First up is {K}!']],
  pair2: [['M:And {K}!'], ['M:And here comes {K}!']],
  go: [['M:Okay! Somebody serve something!'], ['M:First team to {W} wins! Here we go!', 'E:You have to win by two. I do not make the rules.'], ['M:Paddles up! Shoes tied!', 'E:One shoe tied.']],
  serve: [['M:{K} is going to serve!'], ['M:Here comes a serve from {K}!'], ['E:{K} is bouncing the ball. That is allowed.'], ['M:Okay {K}, let us see it!']],
  ace: [['M:Nobody even touched it! That is an ace for {K}!', 'E:They are still looking for it.'], ['M:Ace! Ace! {K} got an ace!', 'E:Fancy.']],
  drive: [['M:Zoom! {K} hit it right past everybody!'], ['M:Whoa! {K} hit that so hard!', 'E:I felt the wind.'], ['M:{K} found the gap!', 'E:They both said, yours. I heard them.']],
  dink: [['M:Ooh, {K} did a sneaky little one!', 'E:Soft. Like a cat on a piano.'], ['M:{K} hit it short, and nobody was home!', 'E:They were all in the back.'], ['M:Dinky dink dink!', 'E:That is the real word for it.']],
  lob: [['M:Up, up, up, and it is in! Nice one, {K}!', 'E:A bird had to move.'], ['M:{K} hit it over everybody!', 'E:It was up there so long.']],
  smash: [['M:Smash! {K} squashed it! Squashed it flat!', 'E:That ball has a family, Marlo.'], ['M:Boom! {K} with the big one!', 'E:My juice box jumped.'], ['M:Oh my gosh! Did you see that? {K}!', 'E:I am sitting right next to you.']],
  net: [['M:{K} hit it in the net.', 'E:The net is playing very well today.'], ['M:Oh no! Right in the net, {K}!', 'E:The net says thank you.'], ['E:Net. I called it. Nobody heard me, but I called it.']],
  out: [['M:That is out! {K} hit it into somebody else\'s yard!'], ['M:Too far, {K}! That is out!', 'E:Out by one sandwich. I measured.'], ['M:Out! It is out!', 'E:The chalk never lies.']],
  servefault: [['M:Oh no, {K}! That serve did not go in!', 'E:It is nice to share points.'], ['E:That serve went to a place. It was not the right place.']],
  whiff: [['M:{K} swung, and missed it!', 'E:It made a nice breeze.'], ['M:Oh no! {K} did not hit it at all!', 'E:The ball is the round one.']],
  miss: [['M:{K} could not get there!', 'E:It was very far. I would have stayed home too.'], ['M:Run, {K}, run! Oh no. Too late.'], ['M:It bounced two times! {K} just missed it!']],
  kitchen: [['M:{K} is in the kitchen! You cannot do that in the kitchen!', 'E:Ask my mother.'], ['M:Get out of the kitchen, {K}!', 'E:Was there at least a snack?']],
  kitchenok: [['M:Gus hit it from the kitchen! Can he do that?', 'E:He has a pass. It is laminated.']],
  early: [['M:{K} did not let it bounce!', 'E:You have to let it bounce first. It has feelings.']],
  dive: [['M:Roz is diving! She got it!', 'E:There goes another elbow.']],
  wake: [['M:Wait. Wait! Theo is awake!', 'E:Oh no. Everybody be polite.']],
  rally: [['M:That was {N} hits! {N}!', 'E:I ran out of fingers.'], ['M:I forgot to breathe!', 'E:Please breathe, Marlo.']],
  midrally: [['M:They are still going!'], ['M:Back and forth, and back and forth!'], ['E:My neck hurts.'], ['M:Hit it where they are not!']],
  tie: [['M:It is all tied up! {S}!', 'E:I like ties. Nobody cries.'], ['M:Now it is {S}!', 'E:Very close. I checked.']],
  lead: [['M:Now who is winning? It is {T}! {S}!'], ['M:The new leaders are {T}! {S}!', 'E:The other team should try getting more points.']],
  blowout: [['M:Wow, it is {S}!', 'E:I am going to draw a horse.', 'M:Edie! People can hear us!'], ['M:It is {S}!', 'E:Somebody is in a pickle.']],
  comeback: [['M:Uh oh! Here come {T}!', 'E:I see them.'], ['M:They keep getting points! Go, {T}!']],
  point: [['M:That makes it {S}!'], ['M:Point for {T}!'], ['M:It is {S}!', 'E:I wrote it on my arm.']],
  gamepoint: [['M:One more point and they win! My tummy feels funny!', 'E:That is the juice.'], ['M:This could be it! Game point for {T}!', 'E:No pressure. A little pressure.']],
  win: [['M:It is over! The winners are {T}! {S}!', 'E:I knew it. I also knew the other one, just in case.'], ['M:They did it! They did it! Hooray for {T}!', 'E:Popsicles for the winners. And for the losers. We have a lot of popsicles.']],
  champ: [['M:The champions of Dill Street are {T}! Bring out the Golden Pickle!', 'E:It is a regular pickle. I painted it.', 'M:Nobody will ever forget this day!', 'E:I already forgot lunch.']],
  lostfinal: [['E:Second place gets the Silver Pickle. It is foil.']],
  draft: [['M:{K} got picked!'], ['E:{K}. Interesting. I would have picked the dog.'], ['M:Ooh! Good one! {K}!'], ['E:{K}. I am nodding.']],
  draftgo: [['M:Everybody line up by the fence! It is time to pick teams!', 'E:Please do not pick me. I am working.']],
  trail: [['E:The other team needs something. A nap. A snack. A point.'], ['E:They are losing, but they have very nice socks.']],
  idle: [['E:Fun fact. A pickle is a cucumber that knows too much.'], ['M:There is a dog on the court! Oh. No. That is a shadow.'], ['E:This game is brought to you by my cousin\'s lemonade. It is mostly water.'], ['M:I can see my house from here!', 'E:We are at your house.'], ['E:The wind is coming from the west. Or somebody left the fan on.'], ['M:Hi mom! She is waving at me!', 'E:She is pointing. You left the hose on.'], ['M:If you hit it over the fence, you have to ask nicely!', 'E:Mister Alvarez has eleven of ours.']],
  test: [['M:Testing! Testing! Is this thing on?', 'E:It is on, Marlo. It is very on.']],
};
const COLOR_TALK = {tomato: ['E:Red. So the ketchup will not show.'], tang: ['E:You can see that orange from space. I asked space.'], mustard: ['E:They are dressed like mustard. Brave.'], pickle: ['E:Green. They are hard to see in the grass. Very sneaky.'], pool: ['E:Blue is a calm color. They do not look calm.'], grape: ['E:Purple. Like kings. And like my tongue.'], gum: ['M:I love the pink!', 'E:It is a lot of pink. I respect it.'], licorice: ['E:All black, in the sun. They will be sorry.']};
const MASCOT_TALK = {Pickles: ['E:Pickles playing pickleball. I hope they are not confused.'], Possums: ['E:If they fall over, do not worry. They are pretending.'], Comets: ['E:A comet is a snowball with somewhere to be.'], Meatballs: ['M:Now I am hungry!', 'E:You are always hungry.'], Geese: ['E:Never turn your back on a goose.'], Socks: ['E:They wanted to be the Shoes. That was taken.'], 'Lawn Lizards': ['E:They sat on a warm rock until it was time to play.'], 'Thunder Muffins': ['E:Loud, and delicious.']};
const KID_TALK = {
  gus: ['E:Gus is eating a sandwich. During the game. I am jealous.'], winnie: ['M:Winnie already ran around the house two times!', 'E:Three times. There she goes.'], des: ['E:Desmond told me the angle of the sun. I did not ask.'], mabel: ['E:Mabel gave me a hard candy. It had fuzz on it. I ate it.'], theo: ['M:Is Theo asleep?', 'E:Shh.'], roz: ['M:Roz has a cast on, and she is playing anyway!', 'E:Nine people signed it. Two are doctors.'], tibbs: ['E:Tiberius wants us to call him Captain Amazing. We talked about it. No.'], priya: ['M:Priya is tapping her foot! She has got the beat!'],
  wes: ['M:And Wes is, um, where is Wes?', 'E:He is right there. He has been right there.'], clem: ['M:Clementine is yelling at her own team!', 'E:That is called being a leader.'], hank: ['E:Hank tipped his hat at me. I did not know what to do, so I saluted.'], juni: ['E:Juniper is dressed for rain. There are no clouds.'], moose: ['M:Moose is so tall!', 'E:He can reach the good cereal.'], pip: ['M:Pip has been talking since breakfast!', 'E:Yesterday\'s breakfast.'], iggy: ['E:Something is dripping off of Iggy\'s paddle. Moving on.'], bea: ['M:Bea brought her bees!', 'E:Nobody move. Except for pickleball.'],
};
const PLACES = ['Maple Street', 'Downstairs', 'Backyard', 'Recess', 'Driveway', 'Left Shoe', 'Treehouse', 'Extra Cheese', 'Sunday Morning', 'Wet Paint', 'Sprinkler', 'Mighty'];
const RIVALS = [{n: 'Elm Court Geese', m: 'geese'}, {n: 'Basement Possums', m: 'possums'}, {n: 'Mighty Meatballs', m: 'meatballs'}, {n: 'Odd Socks', m: 'socks'}, {n: 'Porchlight Comets', m: 'comets'}, {n: 'Gravel Road Lizards', m: 'lizards'}, {n: 'Thunder Muffins', m: 'thunder'}];

// What Marlo says for a team. Names built from the lists are recorded. Anything typed in falls back to the mascot or the color.
function sayTeam(t) {
  const ms = MASCOTS.map(m => m.name), n = t.n.replace(/^the /i, '');
  if (RIVALS.some(r => r.n === n) || PLACES.some(p => ms.some(m => n === p + ' ' + m)) || ms.includes(n)) return 'the ' + n + '!';
  const m = ms.find(m => n.toLowerCase().endsWith(m.toLowerCase())); return m ? 'the ' + m + '!' : 'the ' + COLOR[t.c].name + ' team!';
}
// Cuts a line into the pieces that were recorded.
function pieces(tpl, v) {
  const s = tpl.replace(/\{([KCVWN])\}/g, (m, k) => v[k] ?? '');
  return s.split(/(\{[TOS]\})/).map(p => { const m = /^\{([TOS])\}$/.exec(p); return m ? v['say' + m[1]] : p.replace(/^[\s!.,?]+/, '').trim(); }).filter(Boolean);
}
const clipId = (who, text) => { let h = 2166136261; for (const c of who + text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
