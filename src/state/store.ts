import { canonicalJson } from '../pdf/canonical';
import {
  newClient,
  newId,
  newSession,
  withShortIds,
  type Client,
  type HistoryDocument,
  type Marking,
  type Session,
} from '../domain/types';

/**
 * All client data lives in this in-memory state only. Nothing here is ever
 * written to browser storage, URLs or the console.
 */
export interface AppState {
  client: Client | null;
  /** Sessions and addenda created in this app instance; everything else is read-only. */
  editableSessionIds: string[];
  newAddendumIds: string[];
  /** Contents of the client at the last import or export; null for a new client. */
  baseline: string | null;
  /** Export version of the last imported or exported PDF (0 for a new client). */
  exportVersion: number;
  undo: Marking[][];
  redo: Marking[][];
}

export const initialState: AppState = {
  client: null,
  editableSessionIds: [],
  newAddendumIds: [],
  baseline: null,
  exportVersion: 0,
  undo: [],
  redo: [],
};

export type SessionPatch = Partial<Omit<Session, 'id' | 'markings' | 'addenda'>>;
export type ClientPatch = Partial<Pick<Client, 'name' | 'backgroundNotes' | 'precautions'>>;

export type Action =
  | { type: 'newClient'; clientNumber: string; name: string }
  | { type: 'import'; document: HistoryDocument }
  | { type: 'close' }
  | { type: 'updateClient'; patch: ClientPatch }
  | { type: 'startSession'; date: string; questions?: readonly string[] }
  | { type: 'discardSession'; sessionId: string }
  | { type: 'updateSession'; sessionId: string; patch: SessionPatch }
  | { type: 'setMarkings'; sessionId: string; markings: Marking[] }
  | { type: 'undo'; sessionId: string }
  | { type: 'redo'; sessionId: string }
  | { type: 'addAddendum'; sessionId: string; text: string; now: string }
  | { type: 'exported'; document: HistoryDocument };

const MAX_UNDO = 100;

/** What would be saved, for comparing with what was saved. The PDF numbers its items, so ids are left out of it. */
function contents(client: Client): string {
  return canonicalJson(withShortIds(client));
}

function sortSessions(sessions: Session[]): Session[] {
  return [...sessions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function mapSession(state: AppState, sessionId: string, fn: (s: Session) => Session): AppState {
  if (!state.client || !state.editableSessionIds.includes(sessionId)) return state;
  return { ...state, client: { ...state.client, sessions: state.client.sessions.map((s) => (s.id === sessionId ? fn(s) : s)) } };
}

function markingsOf(state: AppState, sessionId: string): Marking[] | null {
  return state.client?.sessions.find((s) => s.id === sessionId)?.markings ?? null;
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'newClient':
      return { ...initialState, client: newClient(action.clientNumber.trim(), action.name.trim()) };
    case 'import': {
      const client = { ...action.document.client, sessions: sortSessions(action.document.client.sessions) };
      return { ...initialState, client, baseline: contents(client), exportVersion: action.document.exportVersion };
    }
    case 'close':
      return initialState;
    case 'updateClient':
      return state.client ? { ...state, client: { ...state.client, ...action.patch } } : state;
    case 'startSession': {
      if (!state.client || state.editableSessionIds.length > 0) return state;
      const session = newSession(action.date, action.questions);
      return {
        ...state,
        client: { ...state.client, sessions: sortSessions([...state.client.sessions, session]) },
        editableSessionIds: [session.id],
        undo: [],
        redo: [],
      };
    }
    case 'discardSession':
      if (!state.client || !state.editableSessionIds.includes(action.sessionId)) return state;
      return {
        ...state,
        client: { ...state.client, sessions: state.client.sessions.filter((s) => s.id !== action.sessionId) },
        editableSessionIds: state.editableSessionIds.filter((id) => id !== action.sessionId),
        undo: [],
        redo: [],
      };
    case 'updateSession': {
      const next = mapSession(state, action.sessionId, (s) => ({ ...s, ...action.patch }));
      if (next.client && action.patch.date !== undefined) next.client = { ...next.client, sessions: sortSessions(next.client.sessions) };
      return next;
    }
    case 'setMarkings': {
      const before = markingsOf(state, action.sessionId);
      if (!before) return state;
      const next = mapSession(state, action.sessionId, (s) => ({ ...s, markings: action.markings }));
      if (next === state) return state;
      return { ...next, undo: [...state.undo, before].slice(-MAX_UNDO), redo: [] };
    }
    case 'undo': {
      const previous = state.undo.at(-1);
      const current = markingsOf(state, action.sessionId);
      if (!previous || !current) return state;
      const next = mapSession(state, action.sessionId, (s) => ({ ...s, markings: previous }));
      return { ...next, undo: state.undo.slice(0, -1), redo: [...state.redo, current] };
    }
    case 'redo': {
      const following = state.redo.at(-1);
      const current = markingsOf(state, action.sessionId);
      if (!following || !current) return state;
      const next = mapSession(state, action.sessionId, (s) => ({ ...s, markings: following }));
      return { ...next, redo: state.redo.slice(0, -1), undo: [...state.undo, current] };
    }
    case 'addAddendum': {
      if (!state.client || !action.text.trim()) return state;
      const addendum = { id: newId(), createdAt: action.now, text: action.text.trim() };
      return {
        ...state,
        client: {
          ...state.client,
          sessions: state.client.sessions.map((s) => (s.id === action.sessionId ? { ...s, addenda: [...s.addenda, addendum] } : s)),
        },
        newAddendumIds: [...state.newAddendumIds, addendum.id],
      };
    }
    case 'exported':
      return { ...state, baseline: contents(action.document.client), exportVersion: action.document.exportVersion };
  }
}

/** True when the client has data that is not in the latest exported or imported PDF. */
export function hasUnexportedChanges(state: AppState): boolean {
  if (!state.client) return false;
  if (state.baseline === null) return true;
  return contents(state.client) !== state.baseline;
}

export function isEditable(state: AppState, sessionId: string): boolean {
  return state.editableSessionIds.includes(sessionId);
}

/** New markings copied from the latest earlier session. What was recorded after that treatment stays behind. */
export function copiedMarkings(source: Marking[]): Marking[] {
  return source.map((m) => ({ ...m, id: newId(), intensityAfter: null }));
}
