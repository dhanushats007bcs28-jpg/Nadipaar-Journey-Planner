import { toMinutes } from './time.js';
import { activeServices, isCancelled, isJettyClosed } from './calendar.js';

function validDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2]-1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2]-1 && d.getUTCDate() === +m[3];
}
function validTime(s) { return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(s || '')); }

export function legFare(fares, routeId, stopsTravelled, departHHMM) {
  const rule = fares.routes[routeId];
  if (!rule) return 0;
  const base = rule.type === 'flat' ? rule.adult : (rule.adult[Math.max(0, stopsTravelled - 1)] ?? rule.adult.at(-1) ?? 0);
  return base + (toMinutes(departHHMM) >= toMinutes(fares.night_surcharge?.from || '22:00') ? (fares.night_surcharge?.adult || 0) : 0);
}

export function planJourney(data, query) {
  const { network, alerts, fares } = data;
  const q = query || {};
  if (!validDate(q.date) || !validTime(q.time)) return { found:false, reason:'bad-query' };
  const jettyCodes = new Set(network.jetties.map(j => j.code));
  if (!q.from || !q.to || !jettyCodes.has(q.from) || !jettyCodes.has(q.to)) return { found:false, reason:'unknown-jetty' };
  if (q.from === q.to) return { found:false, reason:'same-jetty' };
  if (q.date < network.valid_from || q.date > network.valid_to) return { found:false, reason:'outside-timetable' };
  if (isJettyClosed(alerts, q.from, q.date) || isJettyClosed(alerts, q.to, q.date)) return { found:false, reason:'jetty-closed' };

  const active = activeServices(network, q.date);
  const trips = network.trips.filter(t => active.has(t.service) && !isCancelled(alerts, t.id, q.date));
  const originTrips = trips.filter(t => t.stops.some(s => s.jetty === q.from && s.dep !== null));
  if (!originTrips.length) return { found:false, reason:'no-service' };

  const minChange = Object.fromEntries(network.jetties.map(j => [j.code, j.min_change_min]));
  const closed = code => isJettyClosed(alerts, code, q.date);
  const journeys = [];
  const startAt = toMinutes(q.time);

  function extend(currentJetty, earliest, legs, visited) {
    if (legs.length >= 3) return;
    for (const trip of trips) {
      // A trip can only be boarded once in a journey; each leg represents a different boat.
      if (legs.some(l => l.trip === trip.id)) continue;
      for (let i = 0; i < trip.stops.length - 1; i++) {
        const board = trip.stops[i];
        if (board.jetty !== currentJetty || board.dep === null || closed(board.jetty)) continue;
        const departM = toMinutes(board.dep);
        if (departM < earliest) continue;
        for (let j = i + 1; j < trip.stops.length; j++) {
          const alight = trip.stops[j];
          if (alight.arr === null || closed(alight.jetty) || visited.has(alight.jetty)) continue;
          const arriveM = toMinutes(alight.arr);
          if (arriveM < departM) continue;
          const leg = {
            trip: trip.id, route: trip.route, from: board.jetty, to: alight.jetty,
            depart: board.dep, arrive: alight.arr,
            _departM: departM, _arriveM: arriveM,
            _fare: legFare(fares, trip.route, j-i, board.dep)
          };
          const nextLegs = [...legs, leg];
          if (alight.jetty === q.to) {
            journeys.push(nextLegs);
          } else if (nextLegs.length < 3) {
            const nextVisited = new Set(visited);
            nextVisited.add(alight.jetty);
            extend(alight.jetty, arriveM + (minChange[alight.jetty] ?? 5), nextLegs, nextVisited);
          }
        }
      }
    }
  }
  extend(q.from, startAt, [], new Set([q.from]));
  if (!journeys.length) return { found:false, reason:'no-more-today' };

  journeys.sort((a,b) => {
    const aa=a.at(-1)._arriveM, ba=b.at(-1)._arriveM;
    if (aa !== ba) return aa-ba;
    if (a.length !== b.length) return a.length-b.length;
    if (a[0]._departM !== b[0]._departM) return b[0]._departM-a[0]._departM;
    const ai=a.map(x=>x.trip).join('+'), bi=b.map(x=>x.trip).join('+');
    return ai.localeCompare(bi);
  });
  const best=journeys[0];
  const clean=best.map(({_departM,_arriveM,_fare,...leg})=>leg);
  return { found:true, depart:clean[0].depart, arrive:clean.at(-1).arrive,
    changes:clean.length-1, fare:best.reduce((n,l)=>n+l._fare,0), legs:clean };
}
