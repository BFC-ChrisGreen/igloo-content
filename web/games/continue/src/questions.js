// CONTINUE? question bank. Plain data; facts checked. Rounds get harder from r1 to final.
// answer is the index of the correct option (positions are mixed up on purpose).
export const QUESTIONS = {
  // Round 1: Tutorial (easy)
  r1: [
    {"id":"er-dev","type":"mc","diff":1,"game":"Elden Ring","q":"Which studio developed Elden Ring?","options":["Team Ninja","Bandai Namco Studios","FromSoftware","Bluepoint Games"],"answer":2,"fact":"Its world was built with input from author George R. R. Martin."},
    {"id":"hades-dad","type":"mc","diff":1,"game":"Hades","q":"In Hades, who is Zagreus trying to escape from?","options":["His father, Hades","His uncle, Zeus","Chaos","Thanatos"],"answer":0,"fact":"Every failed escape sends Zagreus back to the House of Hades."},
    {"id":"portal-ai","type":"mc","diff":1,"game":"Portal","q":"What is the name of the AI running the tests in Portal?","options":["SHODAN","Cortana","HAL 9000","GLaDOS"],"answer":3,"fact":"GLaDOS is voiced by Ellen McLain."},
    {"id":"w3-ciri","type":"mc","diff":1,"game":"The Witcher 3","q":"In The Witcher 3, who is Geralt's adopted daughter?","options":["Keira","Ciri","Yennefer","Triss"],"answer":1,"fact":"Ciri carries Elder Blood, which is why the Wild Hunt chases her."},
    {"id":"mc-ender","type":"mc","diff":2,"game":"Minecraft","q":"In Minecraft, what do you throw to find a stronghold?","options":["Blaze rod","Compass","Eye of Ender","Ender pearl"],"answer":2,"fact":"Strongholds hold the End portal."},
    {"id":"au-dev","type":"mc","diff":2,"game":"Among Us","q":"Which studio made Among Us?","options":["Innersloth","Mediatonic","Landfall","Re-Logic"],"answer":0,"fact":"It came out in 2018 but exploded in popularity in 2020."},
    {"id":"sdv-dev","type":"mc","diff":2,"game":"Stardew Valley","q":"Who made Stardew Valley almost entirely on his own?","options":["Toby Fox","Lucas Pope","Jonathan Blow","Eric Barone"],"answer":3,"fact":"He works under the name ConcernedApe."},
    {"id":"tlou-sarah","type":"mc","diff":2,"game":"The Last of Us","q":"In The Last of Us, what is the name of Joel's daughter?","options":["Abby","Sarah","Ellie","Tess"],"answer":1,"fact":"Her story is told in the game's opening prologue."},
  ],
  // Round 2: Speedrun (clues get easier; answer early for more points)
  r2: [
    {"id":"c-hk","type":"clues","diff":2,"game":"Hollow Knight","clues":["A silent wanderer with a nail","A fallen bug kingdom, eaten by Infection","Hallownest, by Team Cherry"],"options":["Dead Cells","Salt and Sanctuary","Hollow Knight","Ori and the Blind Forest"],"answer":2,"fact":"Team Cherry are based in Adelaide, Australia."},
    {"id":"c-celeste","type":"clues","diff":2,"game":"Celeste","clues":["A climb that is also about anxiety","You argue with a dark reflection of yourself","Madeline, strawberries and a mountain"],"options":["Celeste","Super Meat Boy","Katana Zero","Getting Over It"],"answer":0,"fact":"Strawberries are optional: the game says they impress your friends."},
    {"id":"c-ow","type":"clues","diff":3,"game":"Outer Wilds","clues":["Everything resets after 22 minutes","The sun goes supernova, again and again","A Hearthian astronaut explores Nomai ruins"],"options":["No Man's Sky","Returnal","Deathloop","Outer Wilds"],"answer":3,"fact":"The only thing you keep between loops is what you have learned."},
    {"id":"c-de","type":"clues","diff":3,"game":"Disco Elysium","clues":["Your necktie talks to you","Your skills argue inside your head","An amnesiac detective in Revachol"],"options":["Pillars of Eternity","Disco Elysium","Pentiment","Planescape: Torment"],"answer":1,"fact":"There is no combat: every fight is a dice-roll skill check."},
    {"id":"c-bal","type":"clues","diff":2,"game":"Balatro","clues":["Jokers change everything","Poker hands, chips and multipliers","A roguelike deckbuilder by LocalThunk"],"options":["Inscryption","Luck be a Landlord","Balatro","Slay the Spire"],"answer":2,"fact":"It was made by a single developer known as LocalThunk."},
    {"id":"c-lc","type":"clues","diff":3,"game":"Lethal Company","clues":["Meet the quota or else","Co-op scrap hunting on abandoned moons","Working for \"the Company\", by Zeekerss"],"options":["Lethal Company","Content Warning","Phasmophobia","R.E.P.O."],"answer":0,"fact":"Proximity voice chat means your crew hears you scream."},
    {"id":"c-sek","type":"clues","diff":3,"game":"Sekiro","clues":["Break their posture, not their health","A one-armed shinobi called Wolf","Sengoku Japan, by FromSoftware"],"options":["Nioh","Ghost of Tsushima","Wo Long: Fallen Dynasty","Sekiro: Shadows Die Twice"],"answer":3,"fact":"Sekiro won Game of the Year at The Game Awards 2019."},
  ],
  // Round 3: Loading Screen (put in order, closest number wins)
  r3: [
    {"id":"o-fs","type":"order","diff":2,"q":"Oldest to newest","items":[{"label":"Elden Ring","v":2022},{"label":"Demon's Souls","v":2009},{"label":"Bloodborne","v":2015},{"label":"Dark Souls","v":2011}],"fact":"Demon's Souls 2009, Dark Souls 2011, Bloodborne 2015, Elden Ring 2022."},
    {"id":"o-indie","type":"order","diff":3,"q":"Oldest to newest","items":[{"label":"Celeste","v":2018},{"label":"Undertale","v":2015},{"label":"Hollow Knight","v":2017},{"label":"Stardew Valley","v":2016}],"fact":"Undertale 2015, Stardew Valley 2016, Hollow Knight 2017, Celeste 2018."},
    {"id":"o-fps","type":"order","diff":3,"q":"Oldest to newest","items":[{"label":"Portal","v":2007},{"label":"Half-Life","v":1998},{"label":"Doom","v":1993},{"label":"Halo: Combat Evolved","v":2001}],"fact":"Doom 1993, Half-Life 1998, Halo 2001, Portal 2007."},
    {"id":"o-tes","type":"order","diff":4,"q":"Oldest to newest","items":[{"label":"Oblivion","v":2006},{"label":"Skyrim","v":2011},{"label":"Daggerfall","v":1996},{"label":"Morrowind","v":2002}],"fact":"Daggerfall 1996, Morrowind 2002, Oblivion 2006, Skyrim 2011."},
    {"id":"n-sdv","type":"number","diff":2,"game":"Stardew Valley","q":"How many days are in one season in Stardew Valley?","answer":28,"min":1,"max":60,"unit":"days","fact":"Four seasons of 28 days make a 112-day year."},
    {"id":"n-pkmn","type":"number","diff":2,"game":"Pokémon","q":"How many Pokémon were in the original Red and Blue Pokédex?","answer":151,"min":50,"max":300,"unit":"","fact":"Mew, number 151, was added by Game Freak late in development."},
    {"id":"n-bg3","type":"number","diff":3,"game":"Baldur's Gate 3","q":"What is the maximum character level in Baldur's Gate 3?","answer":12,"min":1,"max":30,"unit":"","fact":"Level 12 is the cap: Larian kept to the lower levels of D&D 5e."},
    {"id":"n-hk","type":"number","diff":4,"game":"Hollow Knight","q":"In Hollow Knight, what is the most charm notches you can have?","answer":11,"min":1,"max":20,"unit":"notches","fact":"You start with 3; Salubra sells several of the rest."},
  ],
  // Round 4: Boss Fight (harder)
  r4: [
    {"id":"er-twin","type":"mc","diff":3,"game":"Elden Ring","q":"Who is Malenia's twin?","options":["Rykard","Miquella","Radahn","Mohg"],"answer":1,"fact":"Both twins were born Empyreans, children of Queen Marika."},
    {"id":"hk-dream","type":"mc","diff":3,"game":"Hollow Knight","q":"Which of these is NOT one of Hollow Knight's three Dreamers?","options":["Lurien","Herrah","Hornet","Monomon"],"answer":2,"fact":"Herrah the Beast is Hornet's mother."},
    {"id":"ds-gwyn","type":"mc","diff":3,"game":"Dark Souls","q":"Who is the final boss of the original Dark Souls?","options":["Gwyn, Lord of Cinder","Nameless King","Soul of Cinder","Manus"],"answer":0,"fact":"His theme is a gentle piano piece, unlike any other boss."},
    {"id":"bb-city","type":"mc","diff":3,"game":"Bloodborne","q":"What is the name of the city where Bloodborne is set?","options":["Lordran","Drangleic","Boletaria","Yharnam"],"answer":3,"fact":"Lordran, Drangleic and Boletaria are Souls kingdoms."},
    {"id":"gow-loki","type":"mc","diff":3,"game":"God of War (2018)","q":"At the end of God of War (2018), Atreus is revealed to be called what?","options":["Mimir","Loki","Baldur","Tyr"],"answer":1,"fact":"Faye had named him Loki; Kratos named him after a Spartan."},
    {"id":"hl-mesa","type":"mc","diff":3,"game":"Half-Life","q":"What is the research facility in the original Half-Life called?","options":["City 17","White Forest","Black Mesa","Aperture Science"],"answer":2,"fact":"Gordon Freeman is a theoretical physicist there."},
    {"id":"ut-toby","type":"mc","diff":3,"game":"Undertale","q":"Who created Undertale?","options":["Toby Fox","Eric Barone","Matt Makes Games","Edmund McMillen"],"answer":0,"fact":"He also composed its soundtrack."},
    {"id":"sek-kuro","type":"mc","diff":4,"game":"Sekiro","q":"In Sekiro, what is the name of the Divine Heir Wolf serves?","options":["Genichiro","Emma","Isshin","Kuro"],"answer":3,"fact":"Kuro's Dragon's Heritage is why Wolf keeps coming back to life."},
  ],
  // Round 5: Permadeath (hard)
  r5: [
    {"id":"er-mohg","type":"mc","diff":4,"game":"Elden Ring","q":"Which Elden Ring demigod is known as the Lord of Blood?","options":["Godrick","Mohg","Rykard","Morgott"],"answer":1,"fact":"His full title is Mohg, Lord of Blood, and he rules Mohgwyn Palace."},
    {"id":"bb-gehrman","type":"mc","diff":4,"game":"Bloodborne","q":"Who is the old man in a wheelchair in Bloodborne's Hunter's Dream?","options":["Ludwig","Micolash","Gehrman","Laurence"],"answer":2,"fact":"He is known as the First Hunter."},
    {"id":"ds-art","type":"mc","diff":4,"game":"Dark Souls","q":"Which of Gwyn's knights is known as the Abysswalker?","options":["Artorias","Ornstein","Gough","Ciaran"],"answer":0,"fact":"You fight him in the Artorias of the Abyss DLC."},
    {"id":"md-emmi","type":"mc","diff":4,"game":"Metroid Dread","q":"In Metroid Dread, what are the robots that hunt Samus called?","options":["SA-X","Space Pirates","Chozo Soldiers","E.M.M.I."],"answer":3,"fact":"The SA-X is the hunter from Metroid Fusion."},
    {"id":"halo-john","type":"mc","diff":4,"game":"Halo","q":"What is Master Chief's first name?","options":["Jun","John","Kurt","Frederic"],"answer":1,"fact":"His full designation is Master Chief Petty Officer John-117."},
    {"id":"ds-bt","type":"mc","diff":4,"game":"Death Stranding","q":"In Death Stranding, what do the initials BT stand for?","options":["Bound Timefall","Buried Travellers","Beached Things","Bridge Tethers"],"answer":2,"fact":"Your BB lets Sam sense the BTs."},
  ],
  // Final: New Game+ (very hard)
  final: [
    {"id":"er-3f","type":"mc","diff":5,"game":"Elden Ring","q":"In Elden Ring, what power do the Three Fingers grant?","options":["The Frenzied Flame","The Flame of Ruin","The Black Flame","Ghostflame"],"answer":0,"fact":"Choosing it leads to the Lord of Frenzied Flame ending."},
    {"id":"hk-pop","type":"mc","diff":5,"game":"Hollow Knight","q":"Where is the secret Path of Pain in Hollow Knight?","options":["Deepnest","Kingdom's Edge","The Abyss","White Palace"],"answer":3,"fact":"It is one of the hardest platforming sections in the game."},
    {"id":"p2-merchant","type":"mc","diff":5,"game":"Portal 2","q":"In Portal 2, which character is voiced by Stephen Merchant?","options":["Atlas","Wheatley","Cave Johnson","GLaDOS"],"answer":1,"fact":"Cave Johnson is voiced by J. K. Simmons."},
    {"id":"ff7-home","type":"mc","diff":5,"game":"Final Fantasy VII","q":"In Final Fantasy VII, what is Cloud's hometown?","options":["Junon","Gongaga","Nibelheim","Kalm"],"answer":2,"fact":"Tifa grew up there too; its Shinra Mansion hides dark secrets."},
    {"id":"ds-andre","type":"mc","diff":5,"game":"Dark Souls","q":"In Dark Souls, which blacksmith works in the Undead Parish?","options":["Rickert of Vinheim","Andre of Astora","Vamos","Giant Blacksmith"],"answer":1,"fact":"Vamos works in the Catacombs, Rickert in New Londo and the Giant in Anor Londo."},
  ],
  // spares for replays and skips
  spare: [
    {"id":"p5-cat","type":"mc","diff":3,"game":"Persona 5","q":"What is the name of the Phantom Thieves' cat-like companion?","options":["Teddie","Ryuji","Igor","Morgana"],"answer":3,"fact":"He insists he is not a cat."},
    {"id":"me-ship","type":"mc","diff":3,"game":"Mass Effect","q":"What is the name of Commander Shepard's ship?","options":["Rocinante","Normandy","Pillar of Autumn","Tempest"],"answer":1,"fact":"The Tempest is the ship in Mass Effect: Andromeda."},
    {"id":"rdr2-gang","type":"mc","diff":2,"game":"Red Dead Redemption 2","q":"Which gang does Arthur Morgan ride with?","options":["Lemoyne Raiders","Murfree Brood","Van der Linde gang","O'Driscoll Boys"],"answer":2,"fact":"The O'Driscolls are the gang's bitter rivals."},
    {"id":"cp-johnny","type":"mc","diff":2,"game":"Cyberpunk 2077","q":"Which actor plays Johnny Silverhand in Cyberpunk 2077?","options":["Keanu Reeves","Idris Elba","Norman Reedus","Mads Mikkelsen"],"answer":0,"fact":"Idris Elba joined for the Phantom Liberty expansion."},
    {"id":"tr-eye","type":"mc","diff":3,"game":"Terraria","q":"In Terraria, which boss does a Suspicious Looking Eye summon?","options":["Skeletron","Wall of Flesh","King Slime","Eye of Cthulhu"],"answer":3,"fact":"Use it at night or nothing happens."},
    {"id":"rl-dev","type":"mc","diff":3,"game":"Rocket League","q":"Which studio created Rocket League?","options":["Respawn","Psyonix","Epic Games","Riot Games"],"answer":1,"fact":"Epic Games bought Psyonix in 2019."},
    {"id":"hd2-dev","type":"mc","diff":3,"game":"Helldivers 2","q":"Which studio developed Helldivers 2?","options":["Saber Interactive","Massive Entertainment","Arrowhead Game Studios","Bungie"],"answer":2,"fact":"Arrowhead are based in Stockholm, Sweden."},
    {"id":"sky-jarl","type":"mc","diff":3,"game":"Skyrim","q":"Who is the Jarl of Whiterun when Skyrim begins?","options":["Balgruuf the Greater","Ulfric Stormcloak","Elisif the Fair","Siddgeir"],"answer":0,"fact":"Elisif rules Solitude and Siddgeir rules Falkreath."},
    {"id":"mh-ice","type":"mc","diff":3,"game":"Monster Hunter","q":"Iceborne is the expansion for which Monster Hunter game?","options":["Monster Hunter Rise","Monster Hunter Generations","Monster Hunter 4 Ultimate","Monster Hunter: World"],"answer":3,"fact":"Sunbreak is the expansion for Monster Hunter Rise."},
    {"id":"re7-home","type":"mc","diff":3,"game":"Resident Evil","q":"Which Resident Evil is set in the Bakers' Louisiana plantation house?","options":["Resident Evil 2","Resident Evil 7","Resident Evil Village","Resident Evil 4"],"answer":1,"fact":"It switched the series to first person."},
  ],
};
