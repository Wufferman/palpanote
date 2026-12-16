/** <client-number>_<YYYY-MM-DD>_v<n>.pdf with a client number reduced to safe characters. */
export function sanitiseForFilename(text: string): string {
  const ascii = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[æÆ]/g, (c) => (c === 'æ' ? 'ae' : 'AE'))
    .replace(/[øØ]/g, (c) => (c === 'ø' ? 'oe' : 'OE'))
    .replace(/[^A-Za-z0-9-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 40);
  return ascii || 'client';
}

export function recordFilename(clientNumber: string, date: string, version: number): string {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '0000-00-00';
  return `${sanitiseForFilename(clientNumber)}_${safeDate}_v${Math.max(1, Math.floor(version))}.pdf`;
}

export function clientCopyFilename(clientNumber: string, date: string): string {
  return `${sanitiseForFilename(clientNumber)}_${date}_client_copy.pdf`;
}
