// main.js - connects the form, URL state, journey planner and accessible results.
import { planJourney } from './planner.js';
import { readQuery, toSearch } from './url-state.js';
import { displayTime, toMinutes } from './time.js';

const form = document.querySelector('#search');
const results = document.querySelector('#results');
const swapButton = document.querySelector('#swap');
let data = null;

async function loadData() {
  const names = ['network', 'alerts', 'fares'];
  const loaded = await Promise.all(names.map(async name => {
    const response = await fetch(`data/${name}.json`);
    if (!response.ok) throw new Error(`Unable to load ${name}.json`);
    return response.json();
  }));
  return { network: loaded[0], alerts: loaded[1], fares: loaded[2] };
}

function fillJetties(network) {
  for (const select of [form.elements.from, form.elements.to]) {
    for (const jetty of network.jetties) {
      const option = document.createElement('option');
      option.value = jetty.code;
      option.textContent = jetty.name;
      select.append(option);
    }
  }
}

function currentQuery() {
  const f = form.elements;
  return { from: f.from.value, to: f.to.value, date: f.date.value, time: f.time.value };
}

function fillForm(query) {
  const f = form.elements;
  f.from.value = query.from ?? '';
  f.to.value = query.to ?? '';
  f.date.value = query.date ?? '';
  f.time.value = query.time ?? '';
}

function jettyName(code) {
  return data.network.jetties.find(j => j.code === code)?.name ?? code;
}

function routeName(routeId) {
  return data.network.routes.find(route => route.id === routeId)?.name ?? routeId;
}

function focusResults() {
  results.querySelector('h2')?.focus();
}

function renderNoJourney(result, query) {
  const messages = {
    'bad-query': 'Please choose a date and a time.',
    'unknown-jetty': 'Please choose both jetties from the list.',
    'same-jetty': 'From and To are the same jetty.',
    'outside-timetable': 'This timetable covers 1 January to 31 March 2027 only.',
    'jetty-closed': 'One of these jetties is closed on this date. See the alerts at the jetty.',
    'no-service': `No boats leave ${jettyName(query.from)} on this date.`,
    'no-more-today': `No more boats after ${query.time || 'the selected time'} on this date. Try an earlier time or the next day.`
  };
  results.innerHTML = `<h2 tabindex="-1">No journey found</h2><p>${messages[result.reason] ?? 'No journey is available for this search.'}</p>`;
}

function renderFound(result) {
  const changeLabel = result.changes === 0 ? 'no change' : `${result.changes} ${result.changes === 1 ? 'change' : 'changes'}`;
  const legsMarkup = result.legs.map((leg, index) => {
    let changeMarkup = '';
    if (index > 0) {
      const previous = result.legs[index - 1];
      const wait = toMinutes(leg.depart) - toMinutes(previous.arrive);
      changeMarkup = `<p class="change">Change at ${jettyName(leg.from)}: wait ${wait} min</p>`;
    }
    return `${changeMarkup}<li><p><strong>${routeName(leg.route)}</strong></p><p>Depart <time>${displayTime(leg.depart)}</time> from ${jettyName(leg.from)}</p><p>Arrive <time>${displayTime(leg.arrive)}</time> at ${jettyName(leg.to)}</p></li>`;
  }).join('');

  results.innerHTML = `<h2 tabindex="-1">Journey found</h2><p class="summary">Depart <time>${displayTime(result.depart)}</time> · Arrive <time>${displayTime(result.arrive)}</time> · ${changeLabel} · ₹${result.fare}</p><ol class="legs">${legsMarkup}</ol><button type="button" id="copy-link" class="secondary">Copy link</button><p id="copy-status" role="status"></p>`;
  document.querySelector('#copy-link').addEventListener('click', copyCurrentLink);
}

function render(result, query = currentQuery()) {
  if (!result.found) renderNoJourney(result, query);
  else renderFound(result);
  focusResults();
}

function searchAndRender(query) {
  render(planJourney(data, query), query);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const query = currentQuery();
  history.pushState(null, '', `${location.pathname}${toSearch(query)}`);
  searchAndRender(query);
});

swapButton.addEventListener('click', () => {
  const f = form.elements;
  const from = f.from.value;
  f.from.value = f.to.value;
  f.to.value = from;
});

window.addEventListener('popstate', () => {
  const query = readQuery(location.search);
  if (query) {
    fillForm(query);
    if (data) searchAndRender(query);
  } else {
    fillForm({ from: '', to: '', date: '', time: '' });
    results.replaceChildren();
  }
});

async function copyCurrentLink() {
  const status = document.querySelector('#copy-status');
  const link = location.href;
  try {
    await navigator.clipboard.writeText(link);
    status.textContent = 'Link copied';
  } catch {
    status.innerHTML = `Copying failed. Select and copy this link: <a href="${link}">${link}</a>`;
  }
}

async function initialize() {
  results.setAttribute('aria-live', 'polite');
  try {
    data = await loadData();
    fillJetties(data.network);
    const query = readQuery(location.search);
    if (query) {
      fillForm(query);
      searchAndRender(query);
    }
  } catch {
    results.innerHTML = '<h2 tabindex="-1">Timetable unavailable</h2><p>The timetable could not be loaded. Please try again.</p><button type="button" id="try-again" class="primary">Try again</button>';
    document.querySelector('#try-again').addEventListener('click', initialize);
    focusResults();
  }
}

initialize();
