import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

function loadTs(relativePath, requireMap = {}) {
  const filename = fileURLToPath(new URL(relativePath, import.meta.url));
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const cjs = { exports: {} };
  const requireLib = (specifier) => {
    if (requireMap[specifier]) return requireMap[specifier];
    if (specifier === '@/lib/staff-assistant') return loadTs('../src/lib/staff-assistant.ts');
    throw new Error(`Unexpected require: ${specifier}`);
  };
  new Function('exports', 'require', 'module', outputText)(cjs.exports, requireLib, cjs);
  return cjs.exports;
}

const staff = loadTs('../src/lib/staff-assistant.ts');
const voice = loadTs('../src/lib/staff-assistant-voice.ts');
const reminders = loadTs('../src/lib/dashboard-reminders.ts', {
  '@/lib/staff-assistant': staff,
});
const read = (relativePath) => fs.readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');

test('capability fallback stays disabled on 404 or malformed payloads', () => {
  assert.equal(staff.capabilityFromStatusError({ response: { status: 404 } }).enabled, false);
  assert.equal(staff.readStaffAssistantStatus(null).enabled, false);
  assert.equal(staff.readStaffAssistantStatus({ data: { enabled: true, eligible: true, flags: { voice: true }, seat: { name: 'Riley' } } }).seat.name, 'Riley');
  assert.equal(staff.staffAssistantDisplayName(staff.DISABLED_STAFF_ASSISTANT_STATUS), 'Autrix');
  assert.equal(staff.staffAssistantDisplayName({ ...staff.DISABLED_STAFF_ASSISTANT_STATUS, enabled: true, eligible: true, seat: { name: 'Riley' } }), 'Riley');
});

test('seat patch defaults partial-day PTO to hours_only and keeps browser voice', () => {
  const patch = staff.buildStaffAssistantSeatPatch({
    name: '  Riley  ',
    voice: { rate: 1.2, pitch: 0.8 },
    style: 'warm',
    interactionMode: 'push_to_talk',
    handoffDefaults: {},
  });
  assert.equal(patch.name, 'Riley');
  assert.equal(patch.voice.provider, 'browser');
  assert.equal(patch.handoffDefaults.partialDayRule, 'hours_only');
  assert.deepEqual(staff.buildStaffAssistantChatBody('  hello  ', 'general'), {
    message: 'hello',
    module: 'general',
    stream: true,
  });
});

test('memory writes never hard-delete and archive through PATCH fields', () => {
  const built = staff.buildStaffAssistantMemoryBody({ content: '  Walk the lot  ', kind: 'process' });
  assert.equal(built.ok, true);
  assert.equal(built.body.kind, 'process');
  const memories = staff.readStaffAssistantMemories({
    data: { memories: [{ id: 'm1', title: 'Lot', content: 'Walk', archived: true }] },
  });
  assert.equal(memories[0].archived, true);
});

test('voice helpers cancel speech, prefer Safari mp4, and block occupied mics', () => {
  let cancelled = 0;
  assert.equal(voice.cancelStaffAssistantSpeech({ cancel: () => { cancelled += 1; } }), true);
  assert.equal(cancelled, 1);
  assert.equal(voice.cancelStaffAssistantSpeech(null), false);
  assert.equal(
    voice.pickStaffAssistantRecorderMimeType((type) => type === 'audio/mp4' || type === 'audio/webm'),
    'audio/mp4',
  );
  assert.equal(voice.staffAssistantAudioFilename('audio/mp4'), 'staff-assistant.m4a');
  assert.equal(voice.staffAssistantMicBlockReason({ yaplineHoldsMic: true }), 'yapline');
  assert.equal(voice.staffAssistantMicBlockReason({ meetHoldsMic: true, yaplineHoldsMic: true }), 'meet');
  assert.equal(voice.staffAssistantMicBlockReason({ telnyxHoldsMic: true }), 'telnyx');
});

test('reminders try the plan-exempt dashboard path and fall back on 404', async () => {
  const calls = [];
  const data = await reminders.fetchDashboardReminders('appointments', async (path) => {
    calls.push(path);
    if (path.includes('/api/crm/dashboard/reminders/')) {
      const error = new Error('missing');
      error.response = { status: 404 };
      throw error;
    }
    return { data: { data: { counts: { todayAppointments: 2 } } } };
  });
  assert.deepEqual(calls, [
    '/api/crm/dashboard/reminders/appointments',
    '/api/supraleo/reminders/appointments',
  ]);
  assert.equal(data.counts.todayAppointments, 2);
});

test('chat paths switch only when the staff assistant flag is on', () => {
  assert.equal(staff.staffAssistantChatPath(false), '/api/supraleo/chat');
  assert.equal(staff.staffAssistantChatPath(true), '/api/crm/staff-assistant/chat');
  assert.equal(staff.staffAssistantHistoryPath(true), '/api/crm/staff-assistant/chat/history');
});

test('UI stays gated and does not touch the customer AI hub or sidebar', () => {
  const header = read('../src/components/supra-leo-ai/AutrixHeaderButton.tsx');
  const panel = read('../src/components/supra-leo-ai/SupraLeoPanel.tsx');
  const page = read('../src/app/(dashboard)/crm/supra-leo/page.tsx');
  const nav = read('../src/components/crm/settings/CrmSettingsNav.tsx');
  const sidebar = read('../src/components/app-sidebar.tsx');
  const hub = read('../src/app/(dashboard)/crm/settings/ai-agent/page.tsx');
  assert.ok(header.includes('useStaffAssistantCapability'));
  assert.ok(panel.includes('My Assistant'));
  assert.ok(page.includes('StaffAssistantVoiceBar'));
  assert.ok(nav.includes('/crm/settings/team-assistants'));
  assert.ok(nav.includes('Team Assistants (off)'));
  assert.equal(sidebar.includes('team-assistants'), false);
  assert.equal(hub.includes('staff-assistant'), false);
});
