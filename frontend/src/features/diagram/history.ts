export interface HistoryState<T> {
  past: T[]
  present: T
  future: T[]
}

const LIMIT = 80

export function createHistory<T>(present: T): HistoryState<T> {
  return { past: [], present, future: [] }
}

export function withPresent<T>(state: HistoryState<T>, present: T): HistoryState<T> {
  return { ...state, present }
}

export function recordChange<T>(state: HistoryState<T>, before: T, next: T): HistoryState<T> {
  if (JSON.stringify(before) === JSON.stringify(next)) {
    return { ...state, present: next }
  }
  return {
    past: [...state.past, before].slice(-LIMIT),
    present: next,
    future: [],
  }
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state
  const previous = state.past[state.past.length - 1]
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future].slice(0, LIMIT),
  }
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state
  const [next, ...rest] = state.future
  return {
    past: [...state.past, state.present].slice(-LIMIT),
    present: next,
    future: rest,
  }
}

export function canUndo<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0
}

export function canRedo<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0
}
