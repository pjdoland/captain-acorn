# Audio

All sound is synthesized live with the Web Audio API. There are no audio files.

## Signal chain

```
sound effects ───────────────┐
music player -> music bus ───┴─> master gain -> limiter (compressor) -> speakers
               (0.5, ducked 0.15)  (0.5, or 0 muted)
```

- One shared `AudioContext`, created on first use. Browsers only allow sound after a user gesture, so `main.ts` calls `unlockAudio()` on the first tap, click or key press (and on finger lift, which is when touch screens count a tap).
- The limiter (threshold -14 dB, ratio 4) keeps stacked sounds, like a boss fight over the music, from crackling.
- **Mute** (M, or the pause menu button) sets the master gain to 0, which silences music and effects together, and is saved.
- While the browser tab is hidden the whole context is suspended, and it resumes when the tab comes back.

## Sound effects (`sfx` in src/audio.ts)

Each effect is one or a few short oscillator tones (square, triangle, sawtooth or sine, with a pitch sweep) or a burst of filtered noise from one shared noise buffer.

| Group | Effects |
|---|---|
| Moving | `jump`, `swim`, `boing` (trampoline, seesaw launch), `fall` (pit), `stomp` |
| Hero powers | `shoot` (acorn), `dig`, `crack` (cracked rock breaks), `sneak(on)` (down sweep on, up sweep off), `bark` (also an empty dig), `meow`, `chitter` (Captain Acorn) |
| Pickups | `chain(streak)` (each quick pickup goes a scale step higher), `allChains` (the level's last chain, and the crown on the tally card), `heart`, `fuel`, `secret` (gem) |
| Level | `checkpoint`, `zap` (laser), `hurt`, `oops` (out of hearts), `rescue` (Easy pit bubble), `win` (level complete), `bigWin` (the ending) |
| Bosses | `roar`, `gobble`, `feather`, `chomp`, `charge` (Sphinx eyes glowing), `bonk` (hits a wall, or armor comes off), `ping` (a hit that does no damage), `bossHit`, `now` (the boss is dizzy: hit it now), `boom` (defeat) |
| Menus | `select`, `unlock` (a level opens on the map), `worldOpen` |

Switching heroes plays the new hero's call (`chitter`, `bark` or `meow`), and so does the wrong-hero nudge.

The jetpack has its own looping sound (`setJetSound`): band-passed noise that fades in while Captain Acorn flies and out when he stops. It is switched off on pause, tab hide, level end and shutdown.

## Music (src/music.ts)

A small chiptune sequencer. Each song is a set of parameters, and the melodies are generated from a seed so every level gets its own tune.

### Song structure

16 steps per bar, 16 bars, looping:

| Bars | Section |
|---|---|
| 0 to 3 | Groove intro: drums, bass and arpeggio |
| 4 to 7 | Melody A |
| 8 to 11 | Melody A' (same opening, a new answer) with busier percussion |
| 12 to 15 | Breakdown: lighter drums, a long-note melody B, and a snare roll back into the loop |

Voices: lead, arpeggio (16ths through the chord), bass, and optionally a soft chord pad (underwater) and a low root-and-fifth drone (desert). Drums are a sine kick, a noise snare and hats, in one of several styles, including a darbuka rhythm (maqsum, "doum" and "tek") for the desert and soft kicks with a shaker ("tide") underwater. Waves include 12.5% and 25% pulse waves for the classic 8-bit sound.

Melodies follow the song's chords: strong beats land on a chord tone near the previous note, bar 3 repeats bar 1's motif moved to the new chord, and bar 4 resolves.

### Songs

| Id | When | Character |
|---|---|---|
| `title` | Title screen | A-minor techno |
| `map` | World map | Gentle C major |
| `w1-1` to `w1-3` | City Rooftops | Driving A-minor techno |
| `w2-1` to `w2-3` | School Playground | Bouncy D major |
| `w3-1` to `w3-3` | Underwater Reef | Slow, ethereal Lydian with a glassy sine lead, vibrato, echoes and swelling pads |
| `w4-1` to `w4-3` | Desert Pyramids | Double harmonic ("snake charmer") scale, darbuka rhythm, drone, a bending reedy lead with grace notes |
| `boss-1` to `boss-4` | Boss fights | A faster, harder remix of the world theme (galloping bass, driving drums) |
| `win-1` to `win-4` | After a boss is beaten | A cheerful major-key reprise of the world theme |
| `ending` | Ending | Bright C major |

Each world has one base theme; each level is a variation of it (its own chords, arpeggio pattern, bass, drums, tempo and melody seed). `levelSongId(def)` picks the song for a level.

### When music changes

- `playMusic(id)` fades out the current song and starts the new one, and keeps going if that song is already playing.
- **Pause** ducks the music to 0.15 and brings it back on resume.
- **Level complete** ducks the music under the victory jingle for 1.6 s.
- **Boss defeated:** the boss song fades out, and 1 s later the world's `win-` reprise starts.
- **Ending:** the music ducks under the `bigWin` jingle, and the ending song takes over after 1.4 s.

### Scheduling

A `Player` schedules notes 350 ms ahead on the audio clock, checking every 25 ms. Short stalls (a level loading) don't leave gaps, and after a long stall it skips ahead instead of firing a burst of late notes.
