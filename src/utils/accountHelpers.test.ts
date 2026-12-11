import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canDeletePersonalAccount,
  removeAccountFromSlots,
  pickNextAvailableSlotId,
  resolveDiscoveredSlots,
} from './accountHelpers';

const ALL_SLOTS = [
  'idealfit_cloud_main',
  'idealfit_personal_2',
  'idealfit_personal_3',
  'idealfit_personal_4',
] as const;

test('canDeletePersonalAccount prevents deleting the last remaining account', () => {
  assert.equal(canDeletePersonalAccount(['idealfit_cloud_main'], 'idealfit_cloud_main'), false);
  assert.equal(
    canDeletePersonalAccount(['idealfit_cloud_main', 'idealfit_personal_2'], 'idealfit_personal_2'),
    true
  );
  assert.equal(
    canDeletePersonalAccount(['idealfit_cloud_main', 'idealfit_personal_2'], 'idealfit_personal_3'),
    false
  );
});

test('removeAccountFromSlots removes the target account when multiple exist and keeps order', () => {
  assert.deepEqual(
    removeAccountFromSlots(
      ['idealfit_cloud_main', 'idealfit_personal_2', 'idealfit_personal_3'],
      'idealfit_personal_2'
    ),
    ['idealfit_cloud_main', 'idealfit_personal_3']
  );

  // Refuses to remove the sole remaining account
  assert.deepEqual(
    removeAccountFromSlots(['idealfit_cloud_main'], 'idealfit_cloud_main'),
    ['idealfit_cloud_main']
  );
});

test('pickNextAvailableSlotId reuses freed slots after deletion', () => {
  assert.equal(
    pickNextAvailableSlotId(ALL_SLOTS, ['idealfit_cloud_main', 'idealfit_personal_3']),
    'idealfit_personal_2'
  );
  assert.equal(pickNextAvailableSlotId(ALL_SLOTS, [...ALL_SLOTS]), null);
});

test('resolveDiscoveredSlots respects deleted accounts without resurrecting them', () => {
  // If Personal 2 was deleted in Firestore, only Personal 1 is returned
  assert.deepEqual(
    resolveDiscoveredSlots(['idealfit_cloud_main'], ALL_SLOTS),
    ['idealfit_cloud_main']
  );

  // If Personal 1 was deleted and only Personal 2 remains in Firestore
  assert.deepEqual(
    resolveDiscoveredSlots(['idealfit_personal_2'], ALL_SLOTS),
    ['idealfit_personal_2']
  );

  // Brand-new empty Firestore falls back to first slot
  assert.deepEqual(resolveDiscoveredSlots([], ALL_SLOTS), ['idealfit_cloud_main']);
});
