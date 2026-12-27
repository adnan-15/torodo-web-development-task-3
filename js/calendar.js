
 // calendar.js - which services and trips run on a date.

/** Monday = 0, Tuesday = 1 ... Sunday = 6, for a "YYYY-MM-DD" date. */
export function weekdayIndex(dateStr) {
  const date = new Date(`${dateStr}T00:00:00Z`);
  return (date.getUTCDay() + 6) % 7;
}

/** The ids of the services that run on dateStr, as a Set. */
export function activeServices(network, dateStr) {
  const i = weekdayIndex(dateStr);
  const active = new Set();

  for (const service of network.services) {
    if (service.days[i] === 1) {
      active.add(service.id);
    }
  }

  // Apply date-specific service exceptions.
  for (const exception of network.service_exceptions ?? []) {
    if (exception.date === dateStr) {
      for (const serviceId of exception.add ?? []) {
        active.add(serviceId);
      }

      for (const serviceId of exception.remove ?? []) {
        active.delete(serviceId);
      }
    }
  }

  return active;
}

/** true if an alert of type "cancellation" cancels this trip on this date. */
export function isCancelled(alerts, tripId, dateStr) {
  const list = Array.isArray(alerts) ? alerts : alerts?.alerts ?? [];
  return list.some(alert =>
    alert.type === "cancellation" &&
    (alert.trip === tripId || alert.trip_ids?.includes(tripId)) &&
    (alert.date === dateStr || alert.dates?.includes(dateStr))
  );
}

/** true if the jetty is closed on this date ("from" and "to" are both inclusive). */
export function isJettyClosed(alerts, jettyCode, dateStr) {
  const list = Array.isArray(alerts) ? alerts : alerts?.alerts ?? [];
  return list.some(alert =>
    alert.type === "jetty_closed" &&
    alert.jetty === jettyCode &&
    dateStr >= alert.from &&
    dateStr <= alert.to
  );
}
