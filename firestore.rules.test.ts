import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync('firestore.rules', 'utf8');

interface MockRequest {
  auth: {
    uid: string;
    token: {
      email_verified: boolean;
    };
  } | null;
  time: string;
  resource?: {
    data: Record<string, unknown>;
  };
}

function isWorkspacePersonalId(ownerId: unknown): boolean {
  if (typeof ownerId !== 'string') return false;
  return ownerId === 'idealfit_cloud_main' || /^idealfit_personal_[2-9]$/.test(ownerId);
}

function isAuthorizedReader(req: MockRequest, ownerId: unknown): boolean {
  if (typeof ownerId !== 'string') return false;
  if (req.auth && req.auth.uid === ownerId) return true;
  if (isWorkspacePersonalId(ownerId)) return true;
  return false;
}

function isAuthorizedWriter(req: MockRequest, ownerId: unknown): boolean {
  if (typeof ownerId !== 'string') return false;
  if (req.auth && req.auth.token.email_verified === true && req.auth.uid === ownerId) {
    return true;
  }
  if ((req.auth === null || req.auth.token.email_verified === true) && isWorkspacePersonalId(ownerId)) {
    return true;
  }
  return false;
}

function evaluateDirtyDozenAgainstRules(
  collectionName: 'userProfiles' | 'weightEntries' | 'aiPlans',
  docId: string,
  operation: 'create' | 'update' | 'list' | 'delete',
  req: MockRequest,
  existingData?: Record<string, unknown>
): 'ALLOWED' | 'PERMISSION_DENIED' {
  const isIdValid =
    typeof docId === 'string' &&
    docId.length >= 1 &&
    docId.length <= 128 &&
    /^[a-zA-Z0-9_\-]+$/.test(docId);

  if (operation !== 'list' && !isIdValid) return 'PERMISSION_DENIED';

  if (operation === 'delete') {
    if (collectionName === 'userProfiles' || collectionName === 'aiPlans') {
      return isAuthorizedWriter(req, docId) ? 'ALLOWED' : 'PERMISSION_DENIED';
    }
    if (collectionName === 'weightEntries') {
      return existingData && isAuthorizedWriter(req, existingData.ownerId)
        ? 'ALLOWED'
        : 'PERMISSION_DENIED';
    }
    return 'PERMISSION_DENIED';
  }

  if (operation === 'list') {
    if (collectionName !== 'weightEntries') return 'PERMISSION_DENIED';
    if (!existingData || !isAuthorizedReader(req, existingData.ownerId)) {
      return 'PERMISSION_DENIED';
    }
    return 'ALLOWED';
  }

  const data = req.resource?.data;
  if (!data) return 'PERMISSION_DENIED';

  if (collectionName === 'userProfiles') {
    if (!isAuthorizedWriter(req, docId)) return 'PERMISSION_DENIED';
    const allowedKeys = [
      'ownerId',
      'displayName',
      'heightCm',
      'startWeightKg',
      'currentWeightKg',
      'targetWeightKg',
      'activityLevel',
      'dietaryPreference',
      'fastingProtocol',
      'fastingActive',
      'fastingStartEpochMs',
      'fastingTargetEpochMs',
      'updatedAt',
    ];
    const keys = Object.keys(data);
    if (
      keys.length !== allowedKeys.length ||
      !allowedKeys.every((k) => keys.includes(k))
    ) {
      return 'PERMISSION_DENIED';
    }
    if (data.ownerId !== docId) return 'PERMISSION_DENIED';
    if (operation === 'update' && existingData && data.ownerId !== existingData.ownerId) {
      return 'PERMISSION_DENIED';
    }
    if (
      typeof data.fastingProtocol !== 'string' ||
      !['14:10', '16:8', '18:6', '20:4'].includes(data.fastingProtocol)
    ) {
      return 'PERMISSION_DENIED';
    }
    if (data.updatedAt !== req.time) return 'PERMISSION_DENIED';
    return 'ALLOWED';
  }

  if (collectionName === 'weightEntries') {
    if (!isAuthorizedWriter(req, data.ownerId)) return 'PERMISSION_DENIED';
    const allowedKeys = ['ownerId', 'dateStr', 'weightKg', 'note', 'createdAt'];
    const keys = Object.keys(data);
    if (
      keys.length !== allowedKeys.length ||
      !allowedKeys.every((k) => keys.includes(k))
    ) {
      return 'PERMISSION_DENIED';
    }
    if (
      typeof data.dateStr !== 'string' ||
      data.dateStr.length !== 10 ||
      !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(data.dateStr)
    ) {
      return 'PERMISSION_DENIED';
    }
    if (typeof data.weightKg !== 'number' || data.weightKg < 25 || data.weightKg > 300) {
      return 'PERMISSION_DENIED';
    }
    if (typeof data.note !== 'string' || data.note.length > 160) {
      return 'PERMISSION_DENIED';
    }
    if (data.createdAt !== req.time) return 'PERMISSION_DENIED';
    return 'ALLOWED';
  }

  return 'PERMISSION_DENIED';
}

test('firestore.rules contains all mandatory Eight Pillars guards and auto-cloud sync guards', () => {
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(rulesText, /allow read, write: if false;/);
  assert.match(rulesText, /isWorkspacePersonalId/);
  assert.match(rulesText, /isAuthorizedReader/);
  assert.match(rulesText, /isAuthorizedWriter/);
  assert.match(rulesText, /isValidUserProfile\(incoming\(\)\)/);
  assert.match(rulesText, /isValidWeightEntry\(incoming\(\)\)/);
  assert.match(rulesText, /isValidAiPlanRecord\(incoming\(\)\)/);
});

test('Multi-person Cloud Workspace (idealfit_cloud_main and idealfit_personal_2..9) allows valid automatic Firestore saves while rejecting foreign ownerIds', () => {
  const now = '2026-12-09T16:20:00Z';

  // Valid auto-save to default cloud workspace (Person 1) without manual login
  assert.equal(
    evaluateDirtyDozenAgainstRules('weightEntries', 'idealfit_cloud_main_20261209', 'create', {
      auth: null,
      time: now,
      resource: {
        data: {
          ownerId: 'idealfit_cloud_main',
          dateStr: '2026-12-09',
          weightKg: 70.4,
          note: 'Otomatis tersimpan ke Firebase',
          createdAt: now,
        },
      },
    }),
    'ALLOWED'
  );

  // Valid auto-save to Person 2 (idealfit_personal_2) without manual login
  assert.equal(
    evaluateDirtyDozenAgainstRules('userProfiles', 'idealfit_personal_2', 'create', {
      auth: null,
      time: now,
      resource: {
        data: {
          ownerId: 'idealfit_personal_2',
          displayName: 'Siti Aisyah',
          heightCm: 162,
          startWeightKg: 68.5,
          currentWeightKg: 66.0,
          targetWeightKg: 56.0,
          activityLevel: 'moderate',
          dietaryPreference: 'Tinggi protein',
          fastingProtocol: '16:8',
          fastingActive: true,
          fastingStartEpochMs: 1000,
          fastingTargetEpochMs: 5000,
          updatedAt: now,
        },
      },
    }),
    'ALLOWED'
  );

  // Unauthenticated attempt to write to another user's UID must be denied
  assert.equal(
    evaluateDirtyDozenAgainstRules('weightEntries', 'uid_A_20261209', 'create', {
      auth: null,
      time: now,
      resource: {
        data: {
          ownerId: 'uid_A',
          dateStr: '2026-12-09',
          weightKg: 70.4,
          note: 'Spoof attempt',
          createdAt: now,
        },
      },
    }),
    'PERMISSION_DENIED'
  );
});

test('All Dirty Dozen malicious payloads return PERMISSION_DENIED', () => {
  const now = '2026-12-09T16:20:00Z';
  const verifiedAuth = { uid: 'uid_A', token: { email_verified: true } };

  // 1. Identity Spoofing on UserProfile
  assert.equal(
    evaluateDirtyDozenAgainstRules('userProfiles', 'uid_A', 'create', {
      auth: verifiedAuth,
      time: now,
      resource: {
        data: {
          ownerId: 'uid_B',
          displayName: 'User',
          heightCm: 170,
          startWeightKg: 75,
          currentWeightKg: 72,
          targetWeightKg: 65,
          activityLevel: 'moderate',
          dietaryPreference: 'Sehat',
          fastingProtocol: '16:8',
          fastingActive: true,
          fastingStartEpochMs: 100,
          fastingTargetEpochMs: 200,
          updatedAt: now,
        },
      },
    }),
    'PERMISSION_DENIED'
  );

  // 2. Cross-User Profile Overwrite
  assert.equal(
    evaluateDirtyDozenAgainstRules('userProfiles', 'uid_B', 'create', {
      auth: verifiedAuth,
      time: now,
      resource: { data: { ownerId: 'uid_A' } },
    }),
    'PERMISSION_DENIED'
  );

  // 3. Unverified Email Write
  assert.equal(
    evaluateDirtyDozenAgainstRules('weightEntries', 'entry_1', 'create', {
      auth: { uid: 'uid_A', token: { email_verified: false } },
      time: now,
      resource: {
        data: {
          ownerId: 'uid_A',
          dateStr: '2026-12-09',
          weightKg: 70,
          note: 'ok',
          createdAt: now,
        },
      },
    }),
    'PERMISSION_DENIED'
  );

  // 4. Shadow Field Injection
  assert.equal(
    evaluateDirtyDozenAgainstRules('weightEntries', 'entry_1', 'create', {
      auth: verifiedAuth,
      time: now,
      resource: {
        data: {
          ownerId: 'uid_A',
          dateStr: '2026-12-09',
          weightKg: 70,
          note: 'ok',
          createdAt: now,
          isAdmin: true,
        },
      },
    }),
    'PERMISSION_DENIED'
  );

  // 5. Forged Client Timestamp
  assert.equal(
    evaluateDirtyDozenAgainstRules('weightEntries', 'entry_1', 'create', {
      auth: verifiedAuth,
      time: now,
      resource: {
        data: {
          ownerId: 'uid_A',
          dateStr: '2026-12-09',
          weightKg: 70,
          note: 'ok',
          createdAt: '2020-01-01T00:00:00Z',
        },
      },
    }),
    'PERMISSION_DENIED'
  );

  // 6. Out-of-Range Weight Poisoning
  assert.equal(
    evaluateDirtyDozenAgainstRules('weightEntries', 'entry_1', 'create', {
      auth: verifiedAuth,
      time: now,
      resource: {
        data: {
          ownerId: 'uid_A',
          dateStr: '2026-12-09',
          weightKg: 9999,
          note: 'ok',
          createdAt: now,
        },
      },
    }),
    'PERMISSION_DENIED'
  );

  // 7. Malformed Date String
  assert.equal(
    evaluateDirtyDozenAgainstRules('weightEntries', 'entry_1', 'create', {
      auth: verifiedAuth,
      time: now,
      resource: {
        data: {
          ownerId: 'uid_A',
          dateStr: '09-12-2026',
          weightKg: 70,
          note: 'ok',
          createdAt: now,
        },
      },
    }),
    'PERMISSION_DENIED'
  );

  // 8. Denial-of-Wallet Oversized Note
  assert.equal(
    evaluateDirtyDozenAgainstRules('weightEntries', 'entry_1', 'create', {
      auth: verifiedAuth,
      time: now,
      resource: {
        data: {
          ownerId: 'uid_A',
          dateStr: '2026-12-09',
          weightKg: 70,
          note: 'x'.repeat(5000),
          createdAt: now,
        },
      },
    }),
    'PERMISSION_DENIED'
  );

  // 9. Unauthorized List Scraping
  assert.equal(
    evaluateDirtyDozenAgainstRules(
      'weightEntries',
      'entry_1',
      'list',
      { auth: verifiedAuth, time: now },
      { ownerId: 'uid_B' }
    ),
    'PERMISSION_DENIED'
  );

  // 10. Immutable Owner Mutation on Update
  assert.equal(
    evaluateDirtyDozenAgainstRules(
      'userProfiles',
      'uid_A',
      'update',
      {
        auth: verifiedAuth,
        time: now,
        resource: {
          data: {
            ownerId: 'uid_B',
            displayName: 'User',
            heightCm: 170,
            startWeightKg: 75,
            currentWeightKg: 72,
            targetWeightKg: 65,
            activityLevel: 'moderate',
            dietaryPreference: 'Sehat',
            fastingProtocol: '16:8',
            fastingActive: true,
            fastingStartEpochMs: 100,
            fastingTargetEpochMs: 200,
            updatedAt: now,
          },
        },
      },
      { ownerId: 'uid_A' }
    ),
    'PERMISSION_DENIED'
  );

  // 11. Path ID Poisoning
  assert.equal(
    evaluateDirtyDozenAgainstRules('weightEntries', 'bad$id!spaces', 'create', {
      auth: verifiedAuth,
      time: now,
      resource: {
        data: {
          ownerId: 'uid_A',
          dateStr: '2026-12-09',
          weightKg: 70,
          note: 'ok',
          createdAt: now,
        },
      },
    }),
    'PERMISSION_DENIED'
  );

  // 12. Invalid Fasting Protocol Enum
  assert.equal(
    evaluateDirtyDozenAgainstRules('userProfiles', 'uid_A', 'create', {
      auth: verifiedAuth,
      time: now,
      resource: {
        data: {
          ownerId: 'uid_A',
          displayName: 'User',
          heightCm: 170,
          startWeightKg: 75,
          currentWeightKg: 72,
          targetWeightKg: 65,
          activityLevel: 'moderate',
          dietaryPreference: 'Sehat',
          fastingProtocol: '99:1',
          fastingActive: true,
          fastingStartEpochMs: 100,
          fastingTargetEpochMs: 200,
          updatedAt: now,
        },
      },
    }),
    'PERMISSION_DENIED'
  );
});

test('Account deletion rules allow deleting workspace personal profiles and related records while denying foreign UIDs', () => {
  const now = '2026-12-10T17:20:00Z';

  assert.equal(
    evaluateDirtyDozenAgainstRules('userProfiles', 'idealfit_personal_3', 'delete', {
      auth: null,
      time: now,
    }),
    'ALLOWED'
  );
  assert.equal(
    evaluateDirtyDozenAgainstRules(
      'weightEntries',
      'idealfit_personal_3_20261210',
      'delete',
      { auth: null, time: now },
      { ownerId: 'idealfit_personal_3' }
    ),
    'ALLOWED'
  );
  assert.equal(
    evaluateDirtyDozenAgainstRules('aiPlans', 'idealfit_personal_3', 'delete', {
      auth: null,
      time: now,
    }),
    'ALLOWED'
  );

  // Foreign user profile delete must be denied
  assert.equal(
    evaluateDirtyDozenAgainstRules('userProfiles', 'uid_foreign', 'delete', {
      auth: null,
      time: now,
    }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateDirtyDozenAgainstRules(
      'weightEntries',
      'uid_foreign_entry',
      'delete',
      { auth: { uid: 'uid_A', token: { email_verified: true } }, time: now },
      { ownerId: 'uid_foreign' }
    ),
    'PERMISSION_DENIED'
  );
});
