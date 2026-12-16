/**
 * A carrier moves the compressed history bytes into and out of an exported
 * document. The text-line carrier is the only one today; another carrier (for
 * example QR codes) can implement the same interface later.
 */
export interface CarrierPayload {
  /** Export id, 10 characters of RFC 4648 Base32 (A-Z, 2-7). */
  exportId: string;
  /** SHA-256 (lowercase hex) of the uncompressed JSON bytes. */
  sha256: string;
  /** gzip-compressed JSON bytes. */
  data: Uint8Array;
}

export type CarrierProblem =
  | { code: 'noHistory' }
  | { code: 'mixedExports'; exportIds: string[] }
  | { code: 'incomplete'; exportId: string; total: number; missing: number[]; damaged: DamagedLine[] }
  | { code: 'conflict'; exportId: string; lines: number[] }
  | { code: 'tooLarge' }
  | { code: 'corrupt'; reason: string };

export interface DamagedLine {
  /** Line number if it could still be read, otherwise null. */
  line: number | null;
  reason: 'format' | 'checksum';
}

export type CarrierResult = { ok: true; payload: CarrierPayload; damaged: DamagedLine[] } | { ok: false; problem: CarrierProblem };

export interface HistoryCarrier {
  readonly id: string;
  write(payload: CarrierPayload): string[];
  read(input: string): CarrierResult;
}
