import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateMachineCheck, jpegSize } from './ios_release_preflight.mjs';

const now = Date.parse('2026-12-20T06:00:00Z');
const context = { currentHost: 'test-host', now };
const valid = () => ({ hostname: 'test-host', checkedAt: new Date(now).toISOString(), blocked: false, ownerApprovedUploadHost: true, appStoreConnectReady: true, filePickerCanReadLocalFile: true });

test('unknown upload computer is blocked', () => assert.ok(validateMachineCheck(undefined, context).length));
test('owner block overrides all otherwise passing checks', () => assert.match(validateMachineCheck({ ...valid(), blocked: true }, context).join(), /Stop/));
test('receipt copied from another computer is rejected', () => assert.match(validateMachineCheck({ ...valid(), hostname: 'other-host' }, context).join(), /another computer/));
test('stale receipt is rejected', () => assert.match(validateMachineCheck({ ...valid(), checkedAt: '2026-12-19T05:59:59Z' }, context).join(), /24 hours/));
test('future and invalid timestamps are rejected', () => {
  for (const checkedAt of ['2026-12-20T06:06:00Z', 'unknown']) assert.ok(validateMachineCheck({ ...valid(), checkedAt }, context).length);
});
test('upload availability must be explicitly checked', () => assert.ok(validateMachineCheck({ ...valid(), blocked: undefined }, context).length));
for (const key of ['ownerApprovedUploadHost', 'appStoreConnectReady', 'filePickerCanReadLocalFile']) {
  test(`${key} cannot be omitted or a truthy string`, () => {
    for (const value of [undefined, false, 'true']) assert.ok(validateMachineCheck({ ...valid(), [key]: value }, context).length);
  });
}
test('fresh observed checks for this computer pass', () => assert.deepEqual(validateMachineCheck(valid(), context), []));
test('the packaged native screenshot dimensions are read from the exact files', () => {
  for (const [file, width, height] of [['iphone-6.3-daily-web.jpg', 1206, 2622], ['ipad-13-daily-cuv.jpg', 2064, 2752]]) {
    assert.deepEqual(jpegSize(readFileSync(new URL(`../docs/app-store/screenshots/${file}`, import.meta.url))), { width, height });
  }
});
test('invalid and truncated screenshots are rejected', () => {
  for (const bytes of [Buffer.alloc(0), Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 10, 8])]) assert.throws(() => jpegSize(bytes));
});
