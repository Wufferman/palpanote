import { demoClient } from '../demo/sampleData';
import type { Client, HistoryDocument } from './types';

/**
 * The booking system test: a fictional record is exported, uploaded to the
 * clinic's booking system, downloaded again and read back here. It shows
 * whether that system keeps the text Palpanote needs, before a real client's
 * record depends on it.
 */
const TEST_CLIENT_ID = 'palpanote-booking-test';
export const TEST_CLIENT_NUMBER = 'TEST';

/** Five sessions, so that the history spans more than one page, with Danish letters that a careless system would damage. */
export function bookingTestClient(name: string): Client {
  return { ...demoClient(), id: TEST_CLIENT_ID, clientNumber: TEST_CLIENT_NUMBER, name };
}

/** Whether a PDF that was read back is the test record. Its contents are already covered by the history's own checksum. */
export function isBookingTest(document: HistoryDocument): boolean {
  return document.client.id === TEST_CLIENT_ID;
}
