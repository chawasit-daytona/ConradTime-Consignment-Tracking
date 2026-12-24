import { describe, expect, it } from 'vitest'

import { getDemoJobFixture } from '@/data/fixtures'
import type { DemoScenarioKey, TrackingJob } from '@/types/tracking'

import { stageProgress } from './stages'

describe('stage progress', () => {
  it.each<[DemoScenarioKey, number, string | null]>([
    ['listed', 3, 'ขาย'],
    ['servicing', 2, 'วางจำหน่าย'],
    ['selling', 4, 'จ่ายผู้ฝาก'],
    ['settled', 5, null],
    ['paid', 5, null],
    ['reversed', 5, null],
  ])('%s: has reached stage %i, with %s next', (key, reachedIndex, next) => {
    expect(stageProgress(getDemoJobFixture(key))).toEqual({ reachedIndex, next })
  })

  it('names nothing next once the watch went back to its owner', () => {
    expect(stageProgress(getDemoJobFixture('returned'))).toEqual({ reachedIndex: 0, next: null })
  })

  it('does not announce a repair the watch may not need', () => {
    const job = getDemoJobFixture('listed')
    const milestones: TrackingJob['milestones'] = job.milestones.map(({ key }, index) => ({ key, state: index < 2 ? 'DONE' : 'UPCOMING' }))
    expect(stageProgress({ milestones, currentStatus: 'CONTRACTED' })).toEqual({ reachedIndex: 1, next: 'ดูแลให้นาฬิกาพร้อมขาย' })
  })
})
