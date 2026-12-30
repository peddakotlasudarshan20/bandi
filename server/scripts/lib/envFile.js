// Puts new values into the text of a .env file and leaves its other lines alone.
export function setEnvValues(text, values) {
  const lines = text.trimEnd().split(/\r?\n/);
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${/[#\s"']/.test(value) ? JSON.stringify(value) : value}`;
    const at = lines.findIndex((l) => l.startsWith(`${key}=`));
    if (at >= 0) lines[at] = line;
    else lines.push(line);
  }
  return `${lines.join('\n').trimEnd()}\n`;
}

// Atlas gives an address without a database name. Without one, data would go into "test".
export function withDatabase(uri, name = 'bandi') {
  const match = uri.match(/^(mongodb(?:\+srv)?:\/\/[^/?]+)\/?([^?]*)(\?.*)?$/);
  if (!match) return null;
  const [, start, database, query = ''] = match;
  return `${start}/${database || name}${query}`;
}
