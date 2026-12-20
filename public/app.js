// The screen: shows the saved state and turns taps into changes to it.

import { DARTS_PER_TURN } from './dart.js';
import { addDart, newGame, play, playOn, undo } from './engine.js';
import { modes } from './modes.js';

const $ = (selector) => document.querySelector(selector);

// Everything worth keeping is in `saved`, and it is written to the phone after
// every tap. Switching apps, closing the tab or the browser loses nothing.
//   setup: the last used players and options, to prefill the setup screen
//   game:  the game being played, or null
const STORAGE_KEY = 'simple-darts';
let saved = load();

// 'D' or 'T' while the Double or Triple key waits for a number, otherwise ''.
let modifier = '';

// Which controls are on screen ('setup', 'keypad' or 'result'), and when they
// last replaced other ones.
let controls = '';
let controlsChangedAt = -Infinity;

function load() {
  const fresh = {
    setup: { mode: 'x01', players: [], start: 501, doubleOut: true, draws: null },
    game: null,
  };
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!stored) return fresh;
    if (stored.game) play(stored.game); // throws if the save is damaged
    return { setup: { ...fresh.setup, ...stored.setup }, game: stored.game ?? null };
  } catch (error) {
    console.warn('Could not read the saved game', error);
    return fresh;
  }
}

function update(changes) {
  saved = { ...saved, ...changes };
  modifier = '';
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch (error) {
    console.warn('Could not save the game', error);
  }
  render();
}

function render() {
  $('#setup').hidden = saved.game !== null;
  $('#game').hidden = saved.game === null;
  if (saved.game) renderGame();
  else renderSetup();
}

function showControls(name) {
  if (controls && name !== controls) controlsChangedAt = performance.now();
  controls = name;
}

// When the controls change, new buttons appear under the finger: "Continue" is
// where the 20 was. Drop the second tap of an accidental double tap.
document.addEventListener('click', (event) => {
  if (performance.now() - controlsChangedAt > 400) return;
  event.stopPropagation();
  event.preventDefault();
}, { capture: true });

// Keeps the screen on during a game. The phone takes the lock away whenever the
// app is hidden, so it is asked for again on return, and on every tap because
// Safari refuses it after a reload until something is tapped. Needs HTTPS, or
// localhost.
let screenLock = null;
let screenLockWanted = false;
let screenLockBusy = false;

async function keepScreenOn(wanted = screenLockWanted) {
  screenLockWanted = wanted;
  if (screenLockBusy || !navigator.wakeLock) return;
  screenLockBusy = true;
  try {
    const held = screenLock && !screenLock.released;
    if (screenLockWanted && !held && !document.hidden) {
      screenLock = await navigator.wakeLock.request('screen');
    }
    if (!screenLockWanted) await screenLock?.release();
  } catch (error) {
    console.warn('The screen may turn off', error); // for example to save battery
  }
  screenLockBusy = false;
}
document.addEventListener('visibilitychange', () => keepScreenOn());

// Setup screen

const updateSetup = (changes) => update({ setup: { ...saved.setup, ...changes } });

// With random order on, `draws` has a random number for each player, and the
// lowest throws first. The players stay in the order they were put in, for when
// it is turned off. Naula's order comes from a throw at the board, so it is
// never random.
const isRandom = ({ mode, draws }) => mode === 'x01' && draws !== null;

// The throwing order, as positions in the list of players.
function throwingOrder(setup) {
  const order = [...setup.players.keys()];
  return isRandom(setup) ? order.sort((a, b) => setup.draws[a] - setup.draws[b]) : order;
}

// Moves or removes players, and their draws with them.
function editPlayers(edit) {
  const { players, draws } = saved.setup;
  updateSetup({ players: edit(players), draws: draws && edit(draws) });
}

function renderSetup() {
  showControls('setup');
  keepScreenOn(false);
  const { mode, players, start, doubleOut } = saved.setup;
  const random = isRandom(saved.setup);
  $(`[name=mode][value="${mode}"]`).checked = true;
  $(`[name=start][value="${start}"]`).checked = true;
  $(`[name=out][value="${doubleOut ? 'double' : 'single'}"]`).checked = true;
  $('#x01-options').hidden = mode !== 'x01';
  $('#random').hidden = mode !== 'x01';
  $('#random').setAttribute('aria-pressed', random);

  $('#players').replaceChildren(...throwingOrder(saved.setup).map((i, position) => {
    const name = players[i];
    const row = $('#player-row').content.cloneNode(true);
    row.querySelector('.name').textContent = name;
    row.querySelector('.number').textContent = `${position + 1}.`;

    const handle = row.querySelector('.handle');
    handle.setAttribute('aria-label', `Move ${name}. Drag, or use the up and down arrow keys`);
    handle.hidden = random;
    handle.onpointerdown = (event) => dragPlayer(event, i);
    handle.onkeydown = (event) => {
      const to = i + ({ ArrowUp: -1, ArrowDown: 1 }[event.key] ?? 0);
      if (to === i || !players[to]) return;
      event.preventDefault();
      editPlayers((list) => moved(list, i, to));
      $('#players').children[to].querySelector('.handle').focus();
    };

    const remove = row.querySelector('.remove');
    remove.setAttribute('aria-label', `Remove ${name}`);
    remove.onclick = () => editPlayers((list) => list.toSpliced(i, 1));
    return row;
  }));
  renderStart();
}

// The list with one item taken out and put back at another position.
const moved = (list, from, to) => list.toSpliced(from, 1).toSpliced(to, 0, list[from]);

// Dragging a player by the handle. While the finger is down the rows only slide
// around on the screen. The new order is saved when it is lifted.
function dragPlayer(event, from) {
  const rows = [...$('#players').children];
  if (!event.isPrimary || event.button !== 0 || rows.length < 2) return;

  const handle = event.currentTarget;
  const scroller = $('#setup .scroll');
  const rowHeight = rows[1].offsetTop - rows[0].offsetTop;
  const startY = event.clientY;
  const startScroll = scroller.scrollTop;
  let y = startY;
  let to = from;
  let frame;

  function slideRows() {
    const distance = y - startY + scroller.scrollTop - startScroll;
    const offset = Math.min(Math.max(distance, -from * rowHeight), (rows.length - 1 - from) * rowHeight);
    to = from + Math.round(offset / rowHeight);
    moved([...rows.keys()], from, to).forEach((i, position) => {
      const shift = i === from ? offset : (position - i) * rowHeight;
      rows[i].style.transform = `translateY(${shift}px)`;
      rows[i].querySelector('.number').textContent = `${position + 1}.`;
    });
  }

  // Runs for every frame, so a finger held at the edge keeps a long list scrolling.
  function tick() {
    if (!handle.isConnected) return; // the list was drawn again, see 'storage' below
    const { top, bottom } = scroller.getBoundingClientRect();
    if (y < top + 50 && y < startY) scroller.scrollTop -= 6;
    if (y > bottom - 50 && y > startY) scroller.scrollTop += 6;
    slideRows();
    frame = requestAnimationFrame(tick);
  }

  function drop(position) {
    cancelAnimationFrame(frame);
    editPlayers((list) => moved(list, from, position));
  }

  handle.setPointerCapture(event.pointerId);
  handle.onpointermove = (move) => { y = move.clientY; };
  handle.onpointerup = (up) => {
    y = up.clientY;
    slideRows();
    drop(to);
  };
  handle.onpointercancel = () => drop(from); // interrupted, for example by a call
  rows[from].classList.add('dragged');
  tick();
}

function renderStart() {
  const { mode, players } = saved.setup;
  const count = players.length + ($('#name').value.trim() ? 1 : 0);
  $('#start').disabled = count < modes[mode].minPlayers;
}

function addTypedPlayer() {
  const name = $('#name').value.trim();
  $('#name').value = '';
  if (!name) return;
  const { players, draws } = saved.setup;
  updateSetup({ players: [...players, name], draws: draws && [...draws, Math.random()] });
}

function startGame() {
  const { mode, players, start, doubleOut } = saved.setup;
  const options = mode === 'x01' ? { start, doubleOut } : {};
  update({ game: newGame(mode, options, throwingOrder(saved.setup).map((i) => players[i])) });
}

$('#add').onsubmit = (event) => {
  event.preventDefault();
  addTypedPlayer();
  $('#name').focus();
};
$('#name').oninput = renderStart;
$('#setup').onchange = ({ target }) => {
  if (target.name === 'mode') updateSetup({ mode: target.value });
  if (target.name === 'start') updateSetup({ start: Number(target.value) });
  if (target.name === 'out') updateSetup({ doubleOut: target.value === 'double' });
};
$('#random').onclick = () => {
  const { players, draws } = saved.setup;
  updateSetup({ draws: draws ? null : players.map(() => Math.random()) });
};
$('#start').onclick = () => {
  addTypedPlayer(); // a name that was typed but not added yet still counts
  startGame();
};

// Game screen

function renderGame() {
  const { game } = saved;
  const mode = modes[game.mode];
  const state = play(game);
  const { players, winner, over } = state;
  // After a win the others can play on, until the game is over for everyone.
  const showResult = over || (winner !== null && !game.continued);
  showControls(showResult ? 'result' : 'keypad');
  keepScreenOn(!over);

  $('#title').textContent = mode.title(game.options);
  $('#end').hidden = showResult;
  $('#keypad').hidden = showResult;
  $('#result').hidden = !showResult;
  if (showResult) $('#winner').textContent = `${winner.name} wins`;
  $('#continue').hidden = over;
  $('#new').classList.toggle('primary', over);

  // Playing alone, the last turn stays in the slots until a key is pressed.
  const lastTurnShown = state.turnEnded && !modifier;

  $('#cards').style.setProperty('--players', players.length); // sizes the cards on a tablet
  $('#cards').replaceChildren(...players.map((player, i) => {
    const isTheirTurn = i === state.active && !showResult;
    const darts = state.turnEnded && modifier ? [] : player.darts;
    const thrown = state.turnEnded ? 0 : darts.length;
    const dartsLeft = isTheirTurn ? DARTS_PER_TURN - thrown : 0;
    const { score, lives, note, tone } = mode.card(player, dartsLeft, state);

    const card = $('#card').content.cloneNode(true).firstElementChild;
    card.classList.toggle('active', isTheirTurn || (showResult && player === winner));
    card.classList.toggle('done', player.place > 1 && !over);
    if (isTheirTurn) card.setAttribute('aria-current', 'true');
    card.querySelector('.score').textContent = score ?? '';
    card.querySelector('.score').hidden = score === undefined;
    card.querySelector('.name').textContent = player.name;
    card.querySelector('.lives').hidden = !lives;
    if (lives) showLives(card, lives);
    card.querySelector('.note').textContent = note;
    if (tone) card.querySelector('.note').classList.add(tone);
    card.querySelectorAll('.slots span').forEach((slot, n) => {
      slot.textContent = darts[n]?.label ?? '';
      if (dartsLeft && n === thrown && !lastTurnShown) {
        slot.classList.add('next');
        slot.textContent = modifier;
      }
    });
    return card;
  }));
  $('#cards .active').scrollIntoView({ block: 'center' });

  for (const key of document.querySelectorAll('[data-modifier]')) {
    key.setAttribute('aria-pressed', key.dataset.modifier === modifier);
  }
  $('[data-dart="25"]').disabled = modifier === 'T'; // there is no triple 25
  $('#keypad [data-undo]').disabled = game.darts.length === 0 && !modifier;
}

// lives is a list such as ['full', 'half', 'lost'], one circle for each.
function showLives(card, lives) {
  card.classList.add('has-lives');
  const left = lives.filter((life) => life === 'full').length;
  const label = lives.includes('half') ? 'Half a life left' : `${left} lives left`;
  card.querySelector('.lives').setAttribute('aria-label', label);
  card.querySelector('.lives').replaceChildren(...lives.map((life) => {
    const icon = $('#life').content.cloneNode(true).firstElementChild;
    icon.classList.add(life);
    return icon;
  }));
}

$('#game').onclick = ({ target }) => {
  const { dart, modifier: pressed, undo: isUndo } = target.dataset;
  if (dart !== undefined) {
    update({ game: addDart(saved.game, dart === '0' ? '0' : modifier + dart) });
  } else if (pressed) {
    modifier = modifier === pressed ? '' : pressed;
    renderGame();
  } else if (isUndo !== undefined) {
    // Undo first takes back a Double or Triple that has no number yet.
    update(modifier ? {} : { game: undo(saved.game) });
  }
};

$('#end').onclick = () => {
  if (confirm('End this game?')) update({ game: null });
};
$('#continue').onclick = () => update({ game: playOn(saved.game) });
$('#new').onclick = () => update({ game: null });

// The same game open in two tabs: follow whichever was used last.
window.addEventListener('storage', () => {
  saved = load();
  modifier = '';
  render();
});

render();

// Lets the page open without a connection. Needs HTTPS, or localhost.
navigator.serviceWorker?.register('sw.js')
  .catch((error) => console.warn('No offline copy', error));
