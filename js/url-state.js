
/**
 * Read from, to, date and time from a search string.
 *
 * Return an object with exactly those four keys.
 * Missing values become empty strings.
 * Return null if none of the four parameters is present.
 */
export function readQuery(search) {
  const params = new URLSearchParams(search);

  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const date = params.get('date') ?? '';
  const time = params.get('time') ?? '';

  // Return null if none of the four parameters is present.
  if (
    !params.has('from') &&
    !params.has('to') &&
    !params.has('date') &&
    !params.has('time')
  ) {
    return null;
  }

  return {
    from,
    to,
    date,
    time
  };
}

/**
 * Build the search string in this exact order:
 * from, to, date, time.
 */
export function toSearch(query) {
  const params = new URLSearchParams();

  params.set('from', query.from ?? '');
  params.set('to', query.to ?? '');
  params.set('date', query.date ?? '');
  params.set('time', query.time ?? '');

  return `?${params.toString().replaceAll('%3A', ':')}`;
}
