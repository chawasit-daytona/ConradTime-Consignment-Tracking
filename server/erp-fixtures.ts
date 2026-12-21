import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { TrackingProjection } from '../src/types/tracking.js'

/**
 * The ERP's own answers to the bridge's `job` op for the seven demo
 * scenarios, written by the ERP's tests/tracking-fixtures.test.js (the real
 * ERP flows in its Apps Script mock, published and read through the bridge).
 * That test also fails when these copies fall behind what the ERP sends.
 */
export const ERP_FIXTURES_DIR = fileURLToPath(new URL('../fixtures/erp/', import.meta.url))

export interface ErpFixture {
  /** The scenario the ERP drove: listed, servicing, selling, settled, paid, returned or reversed. */
  scenario: string
  ownerEmail: string | null
  accessVersion: number | string
  projection: TrackingProjection
}

/** Every answer kept in the folder, by file name; none when the folder is missing. */
export function readErpFixtures(dir = ERP_FIXTURES_DIR): ErpFixture[] {
  let names: string[]
  try {
    names = readdirSync(dir).filter((name) => name.endsWith('.json')).sort()
  } catch {
    return []
  }
  return names.map((name) => {
    const answer = JSON.parse(readFileSync(path.join(dir, name), 'utf8')) as Omit<ErpFixture, 'scenario'>
    return { scenario: name.replace(/\.json$/, ''), ...answer }
  })
}
