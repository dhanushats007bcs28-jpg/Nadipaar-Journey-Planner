import { planJourney } from './planner.js';
import { readQuery, toSearch } from './url-state.js';
import { displayTime, toMinutes } from './time.js';

const form = document.querySelector('#search');
const results = document.querySelector('#results');
let data = null;
let copyFallback = '';

async function loadData() {
  const names = ['network', 'alerts', 'fares'];
  const values = await Promise.all(names.map(async name => {
    const response = await fetch(`data/${name}.json`);
    if (!response.ok) throw new Error(`Could not load ${name}`);
    return response.json();
  }));
  return { network: values[0], alerts: values[1], fares: values[2] };
}
function fillJetties(network) {
  for (const select of [form.elements.from, form.elements.to]) {
    for (const jetty of network.jetties) {
      const option = document.createElement('option');
      option.value = jetty.code; option.textContent = jetty.name; select.append(option);
    }
  }
}
function currentQuery() {
  const f=form.elements;
  return {from:f.from.value,to:f.to.value,date:f.date.value,time:f.time.value};
}
function setQuery(q) {
  const f=form.elements;
  for (const k of ['from','to','date','time']) f[k].value=q?.[k] || '';
}
function jettyName(code) { return data.network.jetties.find(j=>j.code===code)?.name || code; }
function message(reason, q) {
  const messages = {
    'bad-query':'Please choose a date and a time.',
    'unknown-jetty':'Please choose both jetties from the list.',
    'same-jetty':'From and To are the same jetty.',
    'outside-timetable':'This timetable covers 1 January to 31 March 2027 only.',
    'jetty-closed':'One of these jetties is closed on this date. See the alerts at the jetty.',
    'no-service':`No boats leave ${jettyName(q.from)} on this date.`,
    'no-more-today':`No more boats after ${q.time} on this date. Try an earlier time or the next day.`
  };
  return messages[reason] || 'No journey could be found.';
}
function render(result, q, moveFocus=true) {
  if (!result.found) {
    results.innerHTML = `<h2 id="results-heading" tabindex="-1">Journey result</h2><p class="notice" role="status">${message(result.reason,q)}</p>`;
  } else {
    const routeName = id => data.network.routes.find(r=>r.id===id)?.name || id;
    let html = `<h2 id="results-heading" tabindex="-1">Your journey</h2>
      <p class="summary">Depart ${displayTime(result.depart)} · Arrive ${displayTime(result.arrive)} · ${result.changes===0?'no change':result.changes+' '+(result.changes===1?'change':'changes')} · ₹${result.fare}</p><ol class="legs">`;
    result.legs.forEach((leg,i) => {
      let change = '';
      if (i>0) {
        const prev=result.legs[i-1];
        const wait=toMinutes(leg.depart)-toMinutes(prev.arrive);
        change = `<p class="change"><strong>Change at ${jettyName(prev.to)}:</strong> wait ${wait} min</p>`;
      }
      html += `<li class="leg">${change}<p><strong>${routeName(leg.route)}</strong></p>
        <p>Depart <time>${displayTime(leg.depart)}</time> from <strong>${jettyName(leg.from)}</strong></p>
        <p>Arrive <time>${displayTime(leg.arrive)}</time> at <strong>${jettyName(leg.to)}</strong></p></li>`;
    });
    html += '</ol>';
    results.innerHTML=html;
  }
  if (moveFocus) document.querySelector('#results-heading')?.focus();
}
function search(q, {history=false, focus=true}={}) {
  setQuery(q);
  if (history) window.history.pushState(q,'',`${window.location.pathname}${toSearch(q)}`);
  const result=planJourney(data,q);
  render(result,q,focus);
}
form.addEventListener('submit', event => {
  event.preventDefault();
  if (!data) return;
  search(currentQuery(),{history:true});
});
document.querySelector('#swap').addEventListener('click',()=>{
  const a=form.elements.from.value; form.elements.from.value=form.elements.to.value; form.elements.to.value=a;
});
document.querySelector('#copy-link').addEventListener('click',async()=>{
  const link=window.location.href;
  const status=document.querySelector('#copy-status');
  try {
    await navigator.clipboard.writeText(link);
    status.textContent='Link copied'; document.querySelector('#copy-fallback').textContent='';
  } catch {
    document.querySelector('#copy-fallback').textContent=link;
    status.textContent='Copy unavailable. Select and copy this link:';
  }
});
window.addEventListener('popstate',event=>{
  if (!data) return;
  const q=event.state || readQuery(window.location.search);
  if (q) search(q,{history:false});
  else { setQuery({}); results.innerHTML=''; }
});
async function start() {
  try {
    data=await loadData();
    fillJetties(data.network);
    const q=readQuery(window.location.search);
    if (q) search(q,{history:false,focus:false});
    else { form.elements.date.value='2027-01-12'; form.elements.time.value='07:00'; }
  } catch (error) {
    results.innerHTML='<h2 id="results-heading" tabindex="-1">Timetable unavailable</h2><p class="notice">The timetable could not be loaded. Please try again.</p><button type="button" id="retry">Try again</button>';
    document.querySelector('#retry')?.addEventListener('click',()=>{results.innerHTML='';start();});
  }
}
start();
