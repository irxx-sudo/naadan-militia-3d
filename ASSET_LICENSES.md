# Credits and rights

The four character rigs and their animations, Naadan Junction, the twelve props, branding, music and recorded dialogue come from the supplied Naadan Militia project. Project ownership and source licence terms remain with their respective rights holders. Inclusion here does not grant a public redistribution licence for those assets. Confirm your publication rights for the music, supplied art and ElevenLabs recordings before distributing the game publicly.

Both supplied music files and all 21 Malayalam recordings are unchanged. [Dialogue metadata](shared/dialogues.json) uses only filename text. The menu file found in the supplied directory was Main_menu_background_music.mp3. The gameplay file is gameplay audio loop.mp3.

## External effects

The [sound-effect manifest](shared/sfx.json) lists the original member names and the local MP3 outputs. These effects were converted to mono 32 kHz MP3 for browser playback. No music was sourced externally.

| Effect source | Author and terms | Usage |
|---|---|---|
| [Sci-Fi Sounds](https://opengameart.org/content/sci-fi-sounds) | Kenney, [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Arcade fire, impacts, boost, blast, shield, thrust, motor |
| [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack) | artisticdude, [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Melee, movement cloth, landing, reload, collect and UI |
| [Wind](https://opengameart.org/content/wind) | IgnasD, [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Grove emitter |
| [Water sounds](https://opengameart.org/content/water-sounds) | Vinrax, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Canal emitter, converted from water_sounds.wav |

Keep the Vinrax credit, link, change notice and licence with distributions. The in-game effect map uses stylized sounds, including repurposed cloth and motor effects. No separate ambience soundtrack is included.

## Scene, fonts and runtime

The village includes adapted props from the [Kenney Nature Kit](https://kenney.nl/assets/nature-kit), CC0. See [notice](public/art/LICENSE-kenney.txt). The supplied local studio fonts are Barlow Condensed and IBM Plex Mono, SIL OFL 1.1. Three.js and Colyseus components use MIT notices. Rapier is distributed under Apache 2.0. See the bundled LICENSE files in public/art and dist/art. Retain applicable notices when redistributing. The npm lockfile pins library versions. Development dependencies and local node_modules are not bundled in the ZIP.

## V1.1 interface art

The user supplied the village backdrop and transparent combat sprite sheet. The runtime samples the sheet into 16 isolated textures. Hero, weapon and arena previews use existing project assets. The layout reference is excluded from the build.

## V1.2 touch controls

The supplied control sheet is included at public/art/controls.png. The game extracts icon masks in memory and draws the chat wheel using SVG. The reference mockups are excluded.


## V1.3 controls and effects

The user-supplied gameplay sheet is included at public/art/naadan-controls-atlas.png. The client reads the control masks at runtime. Weapon and hit cues use original Web Audio synthesis from client/shots.ts. The original audio files remain in the package.
