import './style.css';
import cards from './evidence.json';
import { advance, missed, newRound, pick } from './quiz.mjs';

const screen = document.getElementById('screen');
const counter = document.getElementById('counter');
const meter = document.getElementById('meter');
let round = newRound(cards);
let reading = null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function button(text, onClick, className = '') {
  const node = element('button', className, text);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function heading(name, title) {
  const h = element('h1', '', title);
  h.tabIndex = -1;
  screen.append(element('p', 'eyebrow', name), h);
}

function actions(...buttons) {
  const nav = element('div', 'controls');
  nav.append(...buttons);
  screen.append(nav);
}

function read(section) {
  reading = section;
  show();
}

function evidenceButton() {
  return button('Evidence', () => read('human'), 'quiet');
}

function choose(q) {
  screen.className = 'question';
  heading(q.name, q.question);
  const list = element('div', 'options');
  q.answers.forEach((text, index) => {
    const choice = button(text, () => {
      if (round.questions[round.index] !== q) return;
      pick(round, index);
      show();
    }, 'pick');
    const letter = element('span', 'letter', 'ABC'[index]);
    letter.setAttribute('aria-hidden', 'true');
    choice.prepend(letter);
    list.append(choice);
  });
  screen.append(list);
  const footer = element('div', 'question-foot');
  footer.append(element('span', '', 'Study quiz · For learning only'), evidenceButton());
  screen.append(footer);
}

function answer(q) {
  screen.className = 'answer';
  const choice = round.answers[round.index];
  const correct = choice === q.correct;
  heading(correct ? 'Correct · ' + q.name : 'Answer · ' + q.name, q.answers[q.correct]);
  screen.append(element('p', 'explanation', q.explanation));
  if (!correct) screen.append(element('p', 'notice', 'You chose “' + q.answers[choice] + '”.'));
  const next = round.index + 1 === round.questions.length ? 'My result' : 'Next study';
  actions(evidenceButton(), button(next + ' →', () => { advance(round); show(); }, 'primary'));
}

function evidence(q) {
  screen.className = 'research';
  const section = q[reading];
  const tabs = element('div', 'switch');
  for (const species of ['human', 'mouse']) {
    const option = button(species === 'human' ? 'People' : 'Mice', () => {
      if (species !== reading) {
        read(species);
        screen.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
      }
    });
    option.setAttribute('aria-pressed', String(reading === species));
    tabs.append(option);
  }
  const nav = element('div', 'source-nav');
  nav.append(button('← Back', () => read(null), 'quiet'), tabs);
  screen.append(nav);
  heading(q.name, section.label);
  const notes = element('div', 'notes');
  notes.append(element('p', '', section.finding), element('p', 'caution', section.limitations));
  screen.append(notes);
  const pmids = section.sources.map(s => s.url.match(/\d+/)[0]);
  screen.append(element('p', 'citations', (pmids.length > 1 ? 'PubMed IDs ' : 'PubMed ID ') + pmids.join(' · ')));
}

function start(deck) {
  reading = null;
  round = newRound(deck);
  show();
}

function finish() {
  screen.className = 'finish';
  const incorrect = missed(round);
  const size = round.questions.length;
  heading('Round complete', (size - incorrect.length) + ' of ' + size + ' correct');
  screen.append(element('p', 'explanation', 'A trial can change a marker without changing lifespan. The main outcome tells you which claim researchers tested.'));
  screen.append(element('p', 'notice', 'For discussion · Which result surprised you most, and what would you want researchers to measure next?'));
  screen.append(element('p', 'feedback', 'Spotted an error? Message the moderators with the study name.'));
  const reset = button('Play again', () => start(cards), incorrect.length ? 'quiet' : 'primary');
  if (incorrect.length) actions(reset, button('Retry ' + incorrect.length + ' missed', () => start(incorrect), 'primary'));
  else actions(reset);
}

function show(focus = true) {
  const current = round.questions[round.index];
  const length = round.questions.length;
  counter.textContent = current ? (round.index + 1) + ' / ' + length : 'Done';
  meter.replaceChildren(...round.questions.map((q, index) => {
    const choice = round.answers[index];
    const color = choice !== undefined ? (choice === q.correct ? 'hit' : 'miss') : index === round.index ? 'current' : '';
    return element('span', color);
  }));
  screen.replaceChildren();
  if (!current) finish();
  else if (reading) evidence(current);
  else if (round.answers.length > round.index) answer(current);
  else choose(current);
  if (focus) screen.querySelector('h1').focus({preventScroll:true});
}

show(false);
