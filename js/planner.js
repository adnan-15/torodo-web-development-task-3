
import { toMinutes } from './time.js';
import { activeServices, isCancelled, isJettyClosed } from './calendar.js';

/**
 * Adult fare for one leg (R9).
 */
export function legFare(fares, routeId, stopsTravelled, departHHMM) {
  const routeFare = fares.routes[routeId];

  if (!routeFare) return 0;

  let fare = 0;

  if (routeFare.type === 'flat') {
    fare = routeFare.adult;
  } else if (routeFare.type === 'by_stops') {
    fare = routeFare.adult[stopsTravelled - 1] ?? 0;
  }

  if (
    toMinutes(departHHMM) >=
    toMinutes(fares.night_surcharge.from)
  ) {
    fare += fares.night_surcharge.adult;
  }

  return fare;
}

/**
 * Validate a real YYYY-MM-DD date.
 */
function isValidDate(dateStr) {
  if (typeof dateStr !== 'string') return false;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }

  const [year, month, day] = dateStr.split('-').map(Number);

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validate HH:MM between 00:00 and 23:59.
 */
function isValidQueryTime(time) {
  if (typeof time !== 'string') return false;

  if (!/^\d{2}:\d{2}$/.test(time)) {
    return false;
  }

  const [hours, minutes] = time.split(':').map(Number);

  return (
    hours >= 0 &&
    hours <= 23 &&
    minutes >= 0 &&
    minutes <= 59
  );
}

/**
 * Find the best journey.
 */
export function planJourney(data, query) {
  const network = data.network;

  const alerts = Array.isArray(data.alerts)
    ? data.alerts
    : data.alerts?.alerts ?? [];

  // R2.1: bad-query
  if (
    !query ||
    !isValidDate(query.date) ||
    !isValidQueryTime(query.time)
  ) {
    return { found: false, reason: 'bad-query' };
  }

  // R2.2: unknown-jetty
  const jettyCodes = new Set(
    network.jetties.map(jetty => jetty.code)
  );

  if (
    !query.from ||
    !query.to ||
    !jettyCodes.has(query.from) ||
    !jettyCodes.has(query.to)
  ) {
    return { found: false, reason: 'unknown-jetty' };
  }

  // R2.3: same-jetty
  if (query.from === query.to) {
    return { found: false, reason: 'same-jetty' };
  }

  // R2.4: outside-timetable
  if (
    query.date < network.valid_from ||
    query.date > network.valid_to
  ) {
    return { found: false, reason: 'outside-timetable' };
  }

  // R2.5: jetty-closed
  if (
    isJettyClosed(alerts, query.from, query.date) ||
    isJettyClosed(alerts, query.to, query.date)
  ) {
    return { found: false, reason: 'jetty-closed' };
  }

  const runningServices = activeServices(network, query.date);

  // R3: trips running on the selected service date.
  const runningTrips = network.trips.filter(trip => {
    return (
      runningServices.has(trip.service) &&
      !isCancelled(alerts, trip.id, query.date)
    );
  });

  // R2.6: no-service
  const canBoardAtOrigin = runningTrips.some(trip => {
    return trip.stops.some(stop => {
      return (
        stop.jetty === query.from &&
        stop.dep !== null
      );
    });
  });

  if (!canBoardAtOrigin) {
    return { found: false, reason: 'no-service' };
  }

  const jettyMap = new Map(
    network.jetties.map(jetty => [jetty.code, jetty])
  );

  const queryTime = toMinutes(query.time);

  let bestJourney = null;

  /**
   * R8: Compare two candidate journeys.
   *
   * Priority:
   * 1. Earliest arrival
   * 2. Fewer changes
   * 3. Later first departure
   * 4. Lexicographically smaller trip ID string
   */
  function isBetter(candidate, current) {
    if (!current) return true;

    const candidateArrival = toMinutes(candidate.arrive);
    const currentArrival = toMinutes(current.arrive);

    if (candidateArrival !== currentArrival) {
      return candidateArrival < currentArrival;
    }

    if (candidate.changes !== current.changes) {
      return candidate.changes < current.changes;
    }

    const candidateDeparture = toMinutes(candidate.depart);
    const currentDeparture = toMinutes(current.depart);

    if (candidateDeparture !== currentDeparture) {
      return candidateDeparture > currentDeparture;
    }

    const candidateIds = candidate.legs
      .map(leg => leg.trip)
      .join('+');

    const currentIds = current.legs
      .map(leg => leg.trip)
      .join('+');

    return candidateIds < currentIds;
  }

  /**
   * DFS through all valid journey combinations.
   *
   * currentJetty: current boarding jetty
   * earliestDeparture: earliest allowed departure
   * legs: legs already taken
   * visitedJetties: jetties already visited
   * usedTrips: trip IDs already used
   */
  function search(
    currentJetty,
    earliestDeparture,
    legs,
    visitedJetties,
    usedTrips
  ) {
    // R7: maximum 2 changes = maximum 3 legs.
    if (legs.length >= 3) return;

    for (const trip of runningTrips) {
      if (usedTrips.has(trip.id)) continue;

      const stops = trip.stops;

      // Find possible boarding positions.
      for (
        let boardIndex = 0;
        boardIndex < stops.length;
        boardIndex++
      ) {
        const boardStop = stops[boardIndex];

        if (boardStop.jetty !== currentJetty) {
          continue;
        }

        // Cannot board at the last stop.
        if (boardStop.dep === null) {
          continue;
        }

        const departure = toMinutes(boardStop.dep);

        // R6 and R7: departure must meet the time constraint.
        if (departure < earliestDeparture) {
          continue;
        }

        // Cannot board at a closed jetty.
        if (
          isJettyClosed(
            alerts,
            boardStop.jetty,
            query.date
          )
        ) {
          continue;
        }

        // Search downstream alighting positions.
        for (
          let alightIndex = boardIndex + 1;
          alightIndex < stops.length;
          alightIndex++
        ) {
          const alightStop = stops[alightIndex];

          // Cannot alight at the first stop.
          if (alightStop.arr === null) {
            continue;
          }

          // R7: cannot revisit a previously visited jetty.
          if (visitedJetties.has(alightStop.jetty)) {
            continue;
          }

          // Cannot alight at a closed jetty.
          if (
            isJettyClosed(
              alerts,
              alightStop.jetty,
              query.date
            )
          ) {
            continue;
          }

          const arrival = toMinutes(alightStop.arr);

          const stopsTravelled =
            alightIndex - boardIndex;

          // Calculate fare for this leg.
          const fare = legFare(
            data.fares,
            trip.route,
            stopsTravelled,
            boardStop.dep
          );

          // Internal leg includes fare for accurate aggregation.
          const leg = {
            trip: trip.id,
            route: trip.route,
            from: boardStop.jetty,
            to: alightStop.jetty,
            depart: boardStop.dep,
            arrive: alightStop.arr,
            fare
          };

          const newLegs = [...legs, leg];

          // Destination reached.
          if (alightStop.jetty === query.to) {
            const candidate = {
              found: true,
              depart: newLegs[0].depart,
              arrive: alightStop.arr,
              changes: newLegs.length - 1,
              fare: newLegs.reduce(
                (total, currentLeg) =>
                  total + currentLeg.fare,
                0
              ),

              // Public output must not include internal fare fields.
              legs: newLegs.map(currentLeg => ({
                trip: currentLeg.trip,
                route: currentLeg.route,
                from: currentLeg.from,
                to: currentLeg.to,
                depart: currentLeg.depart,
                arrive: currentLeg.arrive
              }))
            };

            if (isBetter(candidate, bestJourney)) {
              bestJourney = candidate;
            }

            continue;
          }

          // No more transfers allowed after 3 legs.
          if (newLegs.length >= 3) {
            continue;
          }

          const jetty = jettyMap.get(alightStop.jetty);

          if (!jetty) {
            continue;
          }

          // R7: minimum transfer time.
          const nextDeparture =
            arrival + jetty.min_change_min;

          const newVisitedJetties =
            new Set(visitedJetties);

          newVisitedJetties.add(alightStop.jetty);

          const newUsedTrips = new Set(usedTrips);

          newUsedTrips.add(trip.id);

          search(
            alightStop.jetty,
            nextDeparture,
            newLegs,
            newVisitedJetties,
            newUsedTrips
          );
        }
      }
    }
  }

  // Start journey from the origin.
  search(
    query.from,
    queryTime,
    [],
    new Set([query.from]),
    new Set()
  );

  // R2.7: no-more-today
  if (!bestJourney) {
    return {
      found: false,
      reason: 'no-more-today'
    };
  }

  return bestJourney;
}
