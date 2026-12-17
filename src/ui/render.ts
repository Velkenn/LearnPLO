// Redraws everything from app state: scores, table, ticker, panel, popup, hand history.
import { app, nextHandLabel, storeMode } from '../app.ts';
import { STREETS } from '../config.ts';
import { fmt } from '../util.ts';
import { $, $q } from './dom.ts';
import { renderTable } from './table.ts';
import { quizPanel } from '../drills/potCall.ts';
import { cutPanel } from '../drills/cutPot.ts';
import { readPanel } from '../drills/readHands.ts';
import { bombPanel } from '../drills/bombShowdown.ts';
import { isBomb } from '../page.ts';
import { renderStrip } from './daily.ts';
import { renderWelcome } from './welcome.ts';

export function renderScores(): void {
  const s = app.stats, sc = (label: string, v: string) => `<div class="sc"><span>${label}</span><b>${v}</b></div>`;
  $('#scores').innerHTML = sc('Pots', `${s.pr}/${s.pt}`) + (isBomb ? sc('Splits', `${s.hr || 0}/${s.ht || 0}`) : '') +
    sc('Reads', `${s.rr}/${s.rt}`) + sc('Side pots', `${s.sr}/${s.st}`) + sc('Streak', String(s.streak));
}

/** Before the first deal in bomb pots. */
function bombIntroHTML(): string {
  const ante = app.settings.ante;
  return `<h2>You're in the box</h2><p>${app.settings.seats === 9 ? 'Nine' : 'Six'}-handed double board bomb pot. Everyone antes ${fmt(ante)}, there's no betting before the flop, and two boards come out. When a player says “Pot,” announce the raise. When someone's all in for less, build the side pot. At showdown, split each pot between the boards, then read the top board and the bottom board.</p>
    ${storeMode() === 'guest' ? `<p class="muted intro-acct">Want a timer, your own ante, or stats that stick? <button class="linkbtn" id="introSignin">Sign in free</button></p>` : ''}
    <details class="howto"><summary>How to split and read two boards</summary>
    <p>The pot on the flop is the antes: ${app.settings.seats === 9 ? 'nine' : 'six'} players at ${fmt(ante)} is ${fmt(ante * app.settings.seats)}. Pot raises work the same as always: the last bet plus the pot after calling it, or three times the last bet plus everything else out.</p>
    <p>At showdown, cut each pot into two equal stacks, one for each board. If it doesn't split evenly, the odd chip goes to the top board: a $375 pot is $188 top, $187 bottom.</p>
    <p>Read each board on its own. One player can win both halves (a scoop). A tie on one board splits that half, so a player can end up with a quarter of the pot.</p>
    <p>With side pots, read the side pot first. Anyone who loses a board of the side pot can't win that board of the main pot, but still plays for the other board.</p></details>`;
}

function introHTML(): string {
  if (isBomb) return bombIntroHTML();
  return `<h2>You're in the box</h2><p>${app.settings.seats === 9 ? 'Nine' : 'Six'}-handed pot limit Omaha. When a player says “Pot,” announce the raise. When someone's all in for less, build the side pot at the end of that round. At showdown, ship each pot to the right hand, and chop it when hands tie.</p>
    ${storeMode() === 'guest' ? `<p class="muted intro-acct">Want a timer, your own blinds, or stats that stick? <button class="linkbtn" id="introSignin">Sign in free</button></p>` : ''}
    <details class="howto"><summary>How to figure the pot</summary>
    <p>The player calls the bet first, then raises the size of the whole pot after that call. So the raise is the last bet plus the pot after the call.</p>
    <p>The 3× rule: three times the last bet, plus everything else out. Don't count the last bet twice, and leave out the raiser's own chips in front of them. ${app.settings.potStyle === 'rounded' ? 'Rounded pot: work it out, then round up to the next $5. Bets go in $5s, so $2/$5 first in is 3 × $5 + $2 = $17, rounded up to $20, and $1/$3 (bring-in $5) is $15. When a player is all in, their last $1 to $4 doesn\'t play and goes back to them.' : 'At $2/$5 first in, that\'s 3 × $5 + $2 = $17.'}</p>
    <p>Side pots: when someone's all in for less, build the side pot at the end of the round. What's already in the middle stays in the main pot. From each bet this round, take the all-in amount for the main pot (dead money from folded players goes in too, up to that amount). Everything left in front is the side pot, which the all-in player can't win.</p>
    <p>At showdown every hand plays exactly two hole cards and three from the board. Four hearts on board with one heart in hand is not a flush.</p></details>`;
}

export function renderPanel(): void {
  const S = app.S; let h: string;
  if (!S) h = introHTML();
  else if (S.mode === 'quiz') h = `<p class="muted" style="margin:0">${S.caption}. Announce the pot to keep the hand going.</p>`;
  else if (S.mode === 'cut') h = `<p class="muted" style="margin:0">${S.caption}. Build the side pot to keep the hand going.</p>`;
  else if (S.sd && (S.mode === 'showdown' || S.mode === 'done')) h = S.bottom ? bombPanel() : readPanel();
  else if (S.mode === 'done') h = `<h2>Hand's over</h2><p>${S.caption}.</p><button class="btn wide" id="deal">${nextHandLabel()}</button>`;
  else h = `<p class="muted" style="margin-bottom:12px">Follow the action. When someone pots, you announce it.</p>${app.challenge ? '' : '<button class="btn ghost" id="deal">New hand</button>'}`;
  $('#panel').innerHTML = h;
}

function renderTicker(): void {
  const S = app.S;
  $('#street').textContent = !S ? 'Ready' : S.mode === 'showdown' || S.mode === 'done' ? 'Showdown' : S.bottom && S.street === 0 ? 'Antes' : STREETS[S.street];
  $('#caption').textContent = !S ? 'Waiting on a deal' : S.caption;
}

function renderLog(): void {
  const S = app.S, ol = $('#log');
  if (!S) { ol.innerHTML = '<li class="muted">No hands yet.</li>'; return; }
  ol.innerHTML = S.log.map(l => `<li class="${l.st ? 'st' : ''}">${l.t}</li>`).join('');
  ol.scrollTop = ol.scrollHeight;
}

/**
 * While a question is up, the page behind it is pinned where it was. On phones, the keyboard
 * opening for the answer box would otherwise scroll the page, and after "Back to the action" the
 * table would be out of view. When the question closes (or "Look at the table" hides it), the
 * page goes back to exactly where it was. On a computer the table sits beside the question and
 * never leaves the screen (styles/wide.css), so nothing is pinned.
 */
const wide = matchMedia('(min-width:960px)');
let pinnedAt: number | null = null;
function pinPage(): void {
  if (pinnedAt != null || wide.matches) return;
  pinnedAt = window.scrollY;
  const b = document.body.style;
  b.position = 'fixed'; b.top = `-${pinnedAt}px`; b.left = '0'; b.right = '0';
}
function unpinPage(): void {
  if (pinnedAt == null) return;
  const y = pinnedAt; pinnedAt = null;
  const b = document.body.style;
  b.position = ''; b.top = ''; b.left = ''; b.right = '';
  window.scrollTo({ top: y, left: 0, behavior: 'instant' });
}

/** The question popup for pot calls and side pots. */
export function renderModal(): void {
  const S = app.S, m = $('#modal'), box = $('#modalBox');
  const asking = !!S && (S.mode === 'quiz' || S.mode === 'cut'), show = asking && !S!.peek;
  const wasOpen = m.classList.contains('open');
  let fab = $q('#fab');
  if (asking && S!.peek) {
    if (!fab) {
      fab = document.createElement('button'); fab.id = 'fab'; fab.className = 'btn fab'; fab.textContent = 'Back to the question';
      fab.addEventListener('click', unpeek); document.body.appendChild(fab);
    }
  } else fab?.remove();
  if (!show) { m.classList.remove('open'); box.innerHTML = ''; unpinPage(); return; }
  pinPage();
  const old = box.querySelector('input'), keep = old ? old.value : '', oid = old ? old.id : '';
  box.innerHTML = S!.mode === 'cut' ? cutPanel() : quizPanel();
  const inp = box.querySelector('input');
  if (inp) {
    if (!oid || inp.id === oid) inp.value = keep;
    if (!wasOpen) setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch { /* ignore */ } }, 60);
  }
  m.classList.add('open'); fitVV();
}

export function unpeek(): void { if (app.S) { app.S.peek = false; renderModal(); renderPanel(); } }

/** Keep the popup above the phone keyboard. */
export function fitVV(): void {
  const vv = window.visualViewport, m = $q('#modal'), box = $q('#modalBox'); if (!vv || !m || !box) return;
  const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
  m.style.paddingBottom = `calc(env(safe-area-inset-bottom,0px) + ${10 + kb}px)`;
  box.style.maxHeight = `${Math.round(vv.height * .85)}px`;
}

export function render(): void {
  renderScores(); renderTable(); renderTicker(); renderPanel(); renderModal(); renderLog();
  if (app.challenge) renderStrip();
  renderWelcome();
}
