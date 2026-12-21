/**
 * Where the BFF keeps its short-lived state: one-time codes (hashed), sessions
 * and rate-limit counters. Serverless instances share no memory, so production
 * needs a shared store (Upstash Redis or Firestore, chosen when the parts are
 * connected); every entry expires on its own.
 */
export interface Store {
  get(key: string): Promise<string | null>
  set(key: string, value: string, ttlMs: number): Promise<void>
  /** Removes the key. True only for the caller that removed it, so a one-time code is spent once. */
  delete(key: string): Promise<boolean>
  /** Adds one to a counter that lives ttlMs from its first count; returns the new count. */
  increment(key: string, ttlMs: number): Promise<number>
}

/** A Store in one process's memory: for tests and the local dev server only. */
export class MemoryStore implements Store {
  private readonly entries = new Map<string, { value: string; expiresAt: number }>()
  private readonly now: () => number

  constructor(now: () => number = Date.now) {
    this.now = now
  }

  private live(key: string) {
    const entry = this.entries.get(key)
    if (entry && entry.expiresAt <= this.now()) {
      this.entries.delete(key)
      return undefined
    }
    return entry
  }

  async get(key: string) {
    return this.live(key)?.value ?? null
  }

  async set(key: string, value: string, ttlMs: number) {
    this.entries.set(key, { value, expiresAt: this.now() + ttlMs })
  }

  async delete(key: string) {
    return this.live(key) !== undefined && this.entries.delete(key)
  }

  async increment(key: string, ttlMs: number) {
    const entry = this.live(key)
    const count = (entry ? Number(entry.value) : 0) + 1
    this.entries.set(key, { value: String(count), expiresAt: entry?.expiresAt ?? this.now() + ttlMs })
    return count
  }
}
