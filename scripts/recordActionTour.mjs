#!/usr/bin/env node
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Automated /usr/bin/firefox Action Recorder with SVG Title Cards & Closed Captions (.srt)
 * - Launches /usr/bin/firefox on DISPLAY=:0.0 against .runtime-server.json (or QA_BASE_URL)
 * - Captures HD MP4 via /usr/bin/ffmpeg (x11grab)
 * - Drives automated actions via /usr/bin/xdotool (--mode=auto) or guided OAuth demo (--mode=oauth-demo)
 * - Burns & attaches timed Closed Captions (.srt) + SVG title badge overlay
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import readline from 'node:readline';

const args = process.argv.slice(2);
const modeArg = args.find((a) => a.startsWith('--mode='))?.split('=')[1] || 'auto';
const emailArg =
  args.find((a) => a.startsWith('--email='))?.split('=')[1] ||
  process.env.DEMO_GOOGLE_EMAIL ||
  '';
const durationSec = Number(args.find((a) => a.startsWith('--duration='))?.split('=')[1] || 18);

const runtimeFile = path.resolve(process.cwd(), '.runtime-server.json');
let baseUrl = process.env.QA_BASE_URL || 'http://127.0.0.1:3021';
if (!process.env.QA_BASE_URL && fs.existsSync(runtimeFile)) {
  try {
    const info = JSON.parse(fs.readFileSync(runtimeFile, 'utf8'));
    if (info.primaryPort) baseUrl = `http://127.0.0.1:${info.primaryPort}`;
  } catch {
    // fallback
  }
}

const outDir = path.resolve(process.cwd(), 'recordings');
fs.mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const rawMp4 = path.join(outDir, `raw-${stamp}.mp4`);
const finalMp4 = path.join(outDir, `drive-therapy-${modeArg}-${stamp}.mp4`);
const srtPath = path.join(outDir, `drive-therapy-${modeArg}-${stamp}.srt`);
const svgPath = path.join(outDir, `title-badge-${stamp}.svg`);
const pngOverlayPath = path.join(outDir, `title-badge-${stamp}.png`);

const display = process.env.DISPLAY || ':0.0';

function buildSvgTitleCard(subtitle) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="68" viewBox="0 0 540 68">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#101C31" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="#15243E" stop-opacity="0.92"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="536" height="64" rx="16" fill="url(#bg)" stroke="#FFCB5D" stroke-width="2"/>
  <circle cx="32" cy="34" r="10" fill="#FF7A2F"/>
  <text x="54" y="29" fill="#FFCB5D" font-family="sans-serif" font-size="14" font-weight="700">DRIVE THERAPY</text>
  <text x="54" y="49" fill="#E2E8F0" font-family="sans-serif" font-size="12">${subtitle.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>
</svg>`;
}

function buildSrtCaptions(isOauthMode) {
  if (isOauthMode) {
    return [
      '1\n00:00:00,500 --> 00:00:08,000\nStep 1: Launch Drive Therapy and click Sign in with Google (select account & expand Show all services).\n',
      '2\n00:00:08,500 --> 00:00:18,000\nStep 2: Consent screen displays drive.readonly, drive.file, and photospicker.mediaitems.readonly.\n',
      '3\n00:00:18,500 --> 00:00:32,000\nStep 3: Demonstrate drive.readonly browsing, culling, and media playback across existing Drive folders.\n',
      '4\n00:00:32,500 --> 00:00:46,000\nStep 4: Demonstrate photospicker.mediaitems.readonly via Google Photos Picker and drive.file export.\n',
    ].join('\n');
  }
  return [
    '1\n00:00:00,500 --> 00:00:05,000\nWelcome Screen renders immediately on load with zero delay.\n',
    '2\n00:00:05,500 --> 00:00:11,000\nLocal File Manager & Media Player sync mounted local folders and create playlists.\n',
    '3\n00:00:11,500 --> 00:00:17,500\nSound Flower FFT visualizer & Bespoke 10-Band Web Audio EQ.\n',
  ].join('\n');
}

function getScreenSize() {
  try {
    const out = execFileSync('xdpyinfo', ['-display', display], { encoding: 'utf8' });
    const match = out.match(/dimensions:\s+(\d+x\d+)\s+pixels/);
    if (match) return match[1];
  } catch {
    // fallback
  }
  return '1280x720';
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function runXdotool(xdoArgs) {
  try {
    execFileSync('xdotool', xdoArgs, { env: { ...process.env, DISPLAY: display }, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const screenSize = getScreenSize();
  const isOauthMode = modeArg === 'oauth-demo';
  const targetUrl = isOauthMode && emailArg
    ? `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}login_hint=${encodeURIComponent(emailArg)}`
    : baseUrl;

  console.log(`[qa:record] Mode=${modeArg} URL=${targetUrl} Display=${display} (${screenSize})`);
  if (emailArg) {
    console.log(`[qa:record] Target Google Account Hint: ${emailArg}`);
  }

  fs.writeFileSync(srtPath, buildSrtCaptions(isOauthMode), 'utf8');
  fs.writeFileSync(
    svgPath,
    buildSvgTitleCard(isOauthMode ? 'OAuth Consent & Scope Verification Demo' : 'Automated UI & Media Studio Walkthrough'),
    'utf8'
  );

  // Convert SVG title card to PNG via ffmpeg if librsvg/ffmpeg supports it
  let hasOverlayPng = false;
  try {
    execFileSync('ffmpeg', ['-y', '-i', svgPath, pngOverlayPath], { stdio: 'ignore' });
    hasOverlayPng = fs.existsSync(pngOverlayPath);
  } catch {
    hasOverlayPng = false;
  }

  // Launch /usr/bin/firefox
  const ffProc = spawn('/usr/bin/firefox', ['--new-window', targetUrl], {
    env: { ...process.env, DISPLAY: display },
    detached: true,
    stdio: 'ignore',
  });
  ffProc.unref();

  await sleep(3000);

  // Focus Firefox window
  runXdotool(['search', '--onlyvisible', '--class', 'firefox', 'windowactivate', '--sync']);

  // Start ffmpeg x11grab recording
  const ffArgs = [
    '-y',
    '-f', 'x11grab',
    '-framerate', '30',
    '-video_size', screenSize,
    '-i', display,
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-pix_fmt', 'yuv420p',
    rawMp4,
  ];
  const recProc = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'ignore'] });

  if (isOauthMode) {
    console.log('\n[qa:record] Recording started! Complete these shots in Firefox:');
    console.log(`  1. Sign in with ${emailArg || 'your Google test account'}`);
    console.log('  2. Expand "Show all services" on the OAuth Consent Screen');
    console.log('  3. Show Drive scan/stream (drive.readonly), Photos Picker (photospicker.mediaitems.readonly), and Drive export (drive.file)');
    console.log('\nPress ENTER in this terminal when finished to finalize MP4 + Closed Captions...');
    await new Promise((resolve) => {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      rl.question('', () => {
        rl.close();
        resolve();
      });
    });
  } else {
    // Choreographed automated walkthrough
    await sleep(3500);
    // Dismiss Welcome Screen with Escape
    runXdotool(['key', 'Escape']);
    await sleep(2500);
    // Open Media Player via Alt+M / keyboard or tab cycle
    runXdotool(['key', 'ctrl+m']);
    await sleep(Math.max(4000, (durationSec - 8) * 1000));
  }

  // Gracefully stop ffmpeg by sending 'q'
  try {
    recProc.stdin.write('q');
  } catch {
    recProc.kill('SIGINT');
  }

  await new Promise((resolve) => {
    recProc.on('close', resolve);
    setTimeout(resolve, 4000);
  });

  // Post-process: burn closed captions (.srt) + optional SVG-rendered PNG badge into final MP4
  const filters = [];
  if (hasOverlayPng) {
    filters.push(`[0:v][1:v]overlay=24:main_h-overlay_h-24[v1]`);
  }
  const escapedSrt = srtPath.replace(/:/g, '\\:').replace(/'/g, "\\'");
  if (hasOverlayPng) {
    filters.push(`[v1]subtitles='${escapedSrt}':force_style='FontSize=18,PrimaryColour=&H00FFFFFF,BackColour=&H80101C31,BorderStyle=3'[vout]`);
  } else {
    filters.push(`subtitles='${escapedSrt}':force_style='FontSize=18,PrimaryColour=&H00FFFFFF,BackColour=&H80101C31,BorderStyle=3'[vout]`);
  }

  try {
    const postArgs = hasOverlayPng
      ? ['-y', '-i', rawMp4, '-i', pngOverlayPath, '-filter_complex', filters.join(';'), '-map', '[vout]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', finalMp4]
      : ['-y', '-i', rawMp4, '-vf', filters[0].replace('[vout]', ''), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', finalMp4];
    execFileSync('ffmpeg', postArgs, { stdio: 'ignore' });
    fs.unlinkSync(rawMp4);
  } catch {
    if (fs.existsSync(rawMp4)) {
      fs.renameSync(rawMp4, finalMp4);
    }
  }

  console.log(`[qa:record] Saved annotated video: ${finalMp4}`);
  console.log(`[qa:record] Saved Closed Captions (.srt): ${srtPath}`);
  console.log(`[qa:record] Saved SVG Title Card: ${svgPath}`);
}

main().catch((err) => {
  console.error('[qa:record] Failed:', err);
  process.exit(1);
});
