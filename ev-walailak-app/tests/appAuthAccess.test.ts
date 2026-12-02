import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requiresApprovalGate } from '../src/auth/accountAccess.ts';
import { isPageAllowed } from '../src/auth/demoAuth.ts';

test('Pending accounts can enter the website without driving approval', () => {
  assert.equal(isPageAllowed('User', 'profile-settings'), true);
  assert.equal(requiresApprovalGate({ authSource: 'demo' }), false);
  assert.equal(requiresApprovalGate({ authSource: 'supabase', role: 'User', accountStatus: 'Pending' }), false);
  assert.equal(requiresApprovalGate({ authSource: 'supabase', accountStatus: 'Approved' }), false);
  assert.equal(requiresApprovalGate({ authSource: 'supabase' }), true);
});
