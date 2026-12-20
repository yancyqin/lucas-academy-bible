import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { hostname } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MACHINE_CHECK = 'build/app-store/upload-machine-check.json';
const DAY = 24 * 60 * 60 * 1000;

// This receipt is local to the computer. It records observed capabilities, not
// authorization to publish, and never proves that Apple accepted an upload.
export function validateMachineCheck(check, { currentHost = hostname(), now = Date.now() } = {}) {
  if (!check) return ['No local upload check. Read docs/app-store/HANDOFF.md before uploading.'];
  if (check.blocked === true) return ['The owner marked this computer unable to upload. Stop and use another computer.'];
  const errors = [];
  if (check.blocked !== false) errors.push('Upload availability is unknown; blocked must explicitly be false after checking.');
  if (check.hostname !== currentHost) errors.push('The upload check belongs to another computer.');
  const checked = Date.parse(check.checkedAt);
  if (!Number.isFinite(checked) || now - checked > DAY || checked - now > 5 * 60 * 1000) {
    errors.push('The upload check must have a valid timestamp from the last 24 hours.');
  }
  for (const [key, message] of [
    ['ownerApprovedUploadHost', 'Confirm this is the computer the owner intends to use for uploads.'],
    ['appStoreConnectReady', 'Verify App Store Connect sign-in, the correct app/team, and a usable page.'],
    ['filePickerCanReadLocalFile', 'Verify the browser file chooser can select the actual local release asset.'],
  ]) {
    if (check[key] !== true) errors.push(message);
  }
  return errors;
}

// Read original JPEG dimensions without installing an image editor or changing
// pixels. App Store screenshots in this package are native JPEG captures.
export function jpegSize(bytes) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('Expected an original JPEG screenshot.');
  let offset = 2;
  const frames = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  while (offset < bytes.length) {
    if (bytes[offset++] !== 0xff) throw new Error('Invalid JPEG marker.');
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) break;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) throw new Error('Truncated JPEG segment.');
    if (frames.has(marker)) {
      if (length < 8) throw new Error('Truncated JPEG frame.');
      return { width: bytes.readUInt16BE(offset + 5), height: bytes.readUInt16BE(offset + 3) };
    }
    offset += length;
  }
  throw new Error('JPEG dimensions not found.');
}

function run() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('npm run ios:preflight [-- --for-upload] [--binary]');
    console.log('Checks local release files. --for-upload also requires a fresh local machine check; --binary checks the Xcode toolchain.');
    return;
  }
  if (args.some(arg => !['--for-upload', '--binary'].includes(arg))) throw new Error('Unknown option; use --help.');
  const errors = [];
  const json = path => JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'));
  const listing = json('docs/app-store/listing.json');
  const state = json('docs/app-store/release-state.json');
  const screenshots = json('docs/app-store/screenshots.json');
  const pkg = json('package.json');
  if (Number(process.versions.node.split('.')[0]) < 22) errors.push('Use Node.js 22 or later for this project.');
  if (listing.version !== pkg.version || state.version !== pkg.version || screenshots.version !== pkg.version) {
    errors.push('Package, listing, screenshots, and release state versions disagree.');
  }
  const project = readFileSync(resolve(ROOT, 'ios/App/App.xcodeproj/project.pbxproj'), 'utf8');
  const builds = [...project.matchAll(/CURRENT_PROJECT_VERSION = ([^;]+);/g)].map(match => match[1]);
  if (!builds.length || builds.some(build => build !== listing.buildNumber) || state.build !== listing.buildNumber || screenshots.build !== listing.buildNumber) {
    errors.push('Xcode, listing, screenshot, and release-state build numbers disagree.');
  }
  if (!state.testFlight.ownerConfirmedTested) errors.push('The exact TestFlight build has not been owner-tested.');
  if (listing.releaseType !== 'MANUAL' || listing.price !== 'FREE' || listing.inAppPurchases !== false) {
    errors.push('First-release settings must remain manual release, free, and no IAP.');
  }
  for (const [locale, copy] of Object.entries(listing.localizations)) {
    for (const [key, limit] of Object.entries({ name: 30, subtitle: 30, promotionalText: 170, description: 4000, keywords: 100 })) {
      if (!copy[key]?.trim() || [...copy[key]].length > limit) errors.push(`${locale}: missing or over-limit ${key}.`);
    }
  }
  for (const key of ['privacyPolicyUrl', 'supportUrl', 'marketingUrl']) {
    if (!/^https:\/\//.test(listing[key] || '')) errors.push(`Missing HTTPS ${key}.`);
  }
  if (['contactPhone', 'contactFirstName', 'contactLastName', 'contactEmail'].some(key => listing.review[key] != null)) {
    errors.push('Keep private App Review contact fields out of the public listing.');
  }
  for (const shot of screenshots.screenshots) {
    try {
      const bytes = readFileSync(resolve(ROOT, 'docs/app-store', shot.file));
      const dimensions = jpegSize(bytes);
      if (dimensions.width !== shot.width || dimensions.height !== shot.height) errors.push(`${shot.file}: dimensions differ from the manifest.`);
      if (createHash('sha256').update(bytes).digest('hex') !== shot.sha256) errors.push(`${shot.file}: screenshot content changed; review the exact file.`);
    } catch (error) { errors.push(`${shot.file}: ${error.message}`); }
  }
  if (args.includes('--binary')) {
    if (process.platform !== 'darwin') errors.push('Archiving a new iOS binary requires macOS with Xcode. Store metadata work can use another OS.');
    else {
      for (const [command, commandArgs] of [['xcodebuild', ['-version']], ['xcrun', ['--sdk', 'iphoneos', '--show-sdk-version']]]) {
        try { console.log(execFileSync(command, commandArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()); }
        catch { errors.push(`${command} is unavailable; finish Xcode setup before archiving.`); }
      }
      if (!existsSync(resolve(ROOT, 'node_modules/@capacitor/ios'))) errors.push('Run npm ci before a new native build.');
    }
  }
  if (args.includes('--for-upload')) {
    let check;
    try { check = json(MACHINE_CHECK); }
    catch { /* Missing or invalid local receipt must fail closed. */ }
    errors.push(...validateMachineCheck(check));
  }
  for (const error of errors) console.error(`FAIL: ${error}`);
  if (errors.length) { process.exitCode = 1; return; }
  console.log('PASS: Local release files match the recorded version, build, and screenshots.');
  console.log(args.includes('--for-upload') ? 'PASS: Fresh checks for this upload computer are recorded.' : 'Upload capability is NOT verified by this local-files check.');
  console.log('After selecting a file, verify Apple finishes processing it. Save/reload each localization, run Add for Review validation, and verify the final review status.');
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { run(); }
  catch (error) { console.error(`FAIL: ${error.message}`); process.exitCode = 1; }
}
