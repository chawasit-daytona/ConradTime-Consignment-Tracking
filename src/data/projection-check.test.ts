import { describe, expect, it } from 'vitest'

import paid from '../../fixtures/erp/paid.json'
import reversed from '../../fixtures/erp/reversed.json'
import { projectionProblems } from './projection-check'

/** A fresh copy of an ERP snapshot to break on purpose. */
const copy = (answer: { projection: unknown }) => structuredClone(answer.projection) as Record<string, any>

describe('the snapshot check', () => {
  it('passes a snapshot the ERP sent', () => {
    expect(projectionProblems(copy(paid))).toEqual([])
    expect(projectionProblems(copy(reversed))).toEqual([])
  })

  it('names a missing field and one the contract does not have', () => {
    const snapshot = copy(paid)
    delete snapshot.statusReason
    snapshot.internalNote = 'staff only'
    expect(projectionProblems(snapshot)).toEqual(['snapshot.statusReason is missing', 'snapshot.internalNote is not in the contract'])
  })

  it('names a value of the wrong kind', () => {
    const snapshot = copy(paid)
    snapshot.schemaVersion = '1'
    snapshot.currentStatus = 'SHIPPED'
    snapshot.trackingCode = 'CT-0000-1111'
    snapshot.finance.approvedNetAmount = 350000
    snapshot.finance.cashTransferredAmount = '0'
    snapshot.milestones[2].state = 'DONE?'
    snapshot.timeline[0].stage = 'SHOP'
    snapshot.listing = { url: 'http://shop.example' }
    expect(projectionProblems(snapshot)).toEqual([
      'snapshot.schemaVersion should be "0", not "1"',
      'snapshot.trackingCode does not have the right shape: "CT-0000-1111"',
      'snapshot.currentStatus should be one of INTAKE, INSPECTED, CONTRACTED, IN_REPAIR, READY, LISTED, RESERVED, DELIVERED, SOLD, SETTLED, PAID, RETURNED, not "SHIPPED"',
      'milestones[2].state should be one of DONE, CURRENT, SKIPPED, UPCOMING, not "DONE?"',
      'timeline[0].stage should be one of INSPECTION, AGREEMENT, SERVICE, LISTING, SALE, PAYOUT or null, not "SHOP"',
      'finance.approvedNetAmount does not have the right shape: 350000',
      'finance.cashTransferredAmount does not have the right shape: "0"',
      'listing.url does not have the right shape: "http://shop.example"',
    ])
  })

  it('names links that lead nowhere: a correction, a file or a photo the snapshot does not have', () => {
    const snapshot = copy(reversed)
    snapshot.timeline.at(-1).correctsEventIds = ['CSE000000000000GONE']
    snapshot.timeline[0].attachmentIds = ['ATT-GONE']
    snapshot.watch.imageAttachmentId = 'ATT-PHOTO'
    expect(projectionProblems(snapshot)).toEqual([
      'timeline[0] points at attachment ATT-GONE, which the snapshot does not list',
      `timeline[${snapshot.timeline.length - 1}] corrects event CSE000000000000GONE, which the timeline does not have`,
      'watch.imageAttachmentId ATT-PHOTO is not a listed attachment',
    ])
  })

  it('names an email shown whole and a timeline out of order', () => {
    const snapshot = copy(paid)
    snapshot.ownerEmailMasked = 'somchai@example.com'
    snapshot.timeline[0].occurredAt = '2099-01-01T00:00:00+07:00'
    expect(projectionProblems(snapshot)).toEqual([
      'snapshot.ownerEmailMasked shows the whole name before @',
      'snapshot.timeline is not in time order',
    ])
  })

  it('takes no demo-only field: those are added by the page, never sent', () => {
    const snapshot = copy(paid)
    snapshot.isDemo = false
    snapshot.watch.imageUrl = '/images/watch-editorial.jpg'
    expect(projectionProblems(snapshot)).toEqual(['snapshot.isDemo is not in the contract', 'watch.imageUrl is not in the contract'])
  })

  it('refuses what is not an object', () => {
    expect(projectionProblems(null)).toEqual(['the snapshot should be an object'])
    expect(projectionProblems([])).toEqual(['the snapshot should be an object'])
  })
})
