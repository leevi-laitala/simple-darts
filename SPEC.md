# Simple Darts: specification

A darts score calculator for a phone, used by one scorekeeper in a bar. It keeps the score and whose turn it is, and nothing else.

Status: 301/501 and naula work.

## Out of scope

Statistics, game history, accounts, ads, reading the board from a photo, sets and legs, light mode, sounds.

## Setup screen

- Game: Darts or Naula. Everything else that can be set belongs to Darts only:
  - Points: 301 or 501.
  - Out: double or single.
  - Random order: draws a throwing order and shows it in the list. The order stays for the next games too. Turning it off brings back the order the players were put in, and turning it on again draws a new one. A player added while it is on gets a random place.
- Players: any number, at least two for naula. Add by name, remove, and drag by the handle to change the order. They throw in list order unless the order is random.
- A name that is typed but not added still joins when the game starts.
- The last choices and players are filled in next time.

## Game screen

One card per player, in throwing order. A card shows:

- the name
- 301/501: the remaining score, counting down dart by dart
- naula: five lives as circles, marked off from left to right, with a slash when half used and a cross when lost
- three slots with the current or last turn, such as `0`, `T2`, `15`. They clear when that player is up again, or with the next key when playing alone
- one line under the slots: the turn's total, and what matters right now, such as "Finish 19 D16", "Bust", "Beat 57" or "20, needs 38 more"

The player whose turn it is has a green bar on the left, and the slot for the next dart is outlined. The list scrolls to that player by itself.

The keypad has 1–20, 25, 0 (a miss), Double, Triple and Undo.

- Double and Triple are pressed before the number, apply to one dart, and turn off if pressed again. The outlined slot shows `D` or `T` meanwhile.
- Triple 25 doesn't exist, so 25 is disabled while Triple is on.
- The turn passes on after three darts, or at once after a bust.
- Undo takes back one dart at a time, as far as the start of the game. It also works after a bust or a win.
- When the controls change (start, win, continue), taps are ignored for 0.4 s, so a double tap can't press a button that has just appeared.

"End game" asks for confirmation.

When somebody wins, the keypad gives way to the winner's name, with Undo and New game. New game goes to the setup screen, where the order for the next game is set.

On a phone held upright the cards are above the keypad, and on its side they are to the left of it. A tablet or a computer does the same, but there the keys keep a normal size and the cards grow to share the rest of the screen, so everyone can read the scores from a distance. The fewer the players, the bigger the scores.

The screen stays on until the game is over. The phone can refuse, for example to save battery. It needs HTTPS.

## 301 and 501

- Each dart is subtracted from the score. Exactly 0 wins.
- Double out: the last dart must be a double. The bullseye (D25) counts as one.
- Bust: going below 0, and with double out also reaching 1, or 0 without a double. The score returns to what it was before the turn.
- After the win, Continue lets the others play on for second place and so on, until one player is left. With two players there is nothing left to play for, so it isn't offered.

**Suggested finish.** Shown for the player throwing, when the score can be finished with the darts left in the turn. It is the easiest finish rather than the greediest: singles are easier than doubles and triples, and the bullseye is hardest. Between equally easy ones it prefers D16, because hitting the single instead still leaves a double (32, 16, 8, 4, 2). 51 gives `19 D16`, not `T16 1 D1`.

## Naula

- The throwing order comes from a throw at the board with the wrong hand. That is done outside the app, and the players are put in that order on the setup screen.
- A turn is three darts, and their total counts. It must be higher than the previous player's total. An equal or lower total costs a life.
- The next player always has to beat the total just thrown, also when it was a failure.
- The first turn of the game has nothing to beat.
- Everyone has five lives. Without lives a player is out and skipped. The last one left wins.
- **The last life.** The first failure only halves it, and the same player throws three new darts at once:
  - The second try is against the same total as the first. The failed total is forgotten.
  - If it succeeds, the player stays in with half a life. If it fails, the player is out.
  - With half a life, the next failure means out, with no second try.
- After a player is knocked out, the next one has to beat the total that knocked them out.

## Keeping the game when you switch apps

No back end is needed. The game is saved in the phone's browser (`localStorage`) after every dart, so it survives switching apps, a closed tab, and a restarted browser.

The phone may still drop the page from memory while another app is open, and the browser then has to load it again. A service worker keeps a copy of the app on the phone, so this works without a signal too. It needs HTTPS.

Limits:

- The game lives on one phone, in one browser. On an iPhone, the Home Screen app and Safari don't share it.
- Private browsing forgets it when the tab is closed.
- Safari clears a site's data after about 7 days of use without visiting the site. That only loses the prefilled names.

## How it's built

Plain HTML, CSS and JavaScript: no framework, no dependencies, no build step.

A game is saved as its settings plus the list of darts, and the scores are worked out by replaying the darts. That makes undo "remove the last dart".

| File in `public/` | What's there |
|---|---|
| `engine.js` | players, turns, undo. Knows no game's rules |
| `modes.js` | the rules of each game type, and what its cards show |
| `checkout.js` | the suggested finish |
| `dart.js` | reads a dart such as `T20` |
| `app.js` | the screen |
| `sw.js` | the offline copy |

A new game type is a new entry in `modes.js`, plus a choice on the setup screen.
