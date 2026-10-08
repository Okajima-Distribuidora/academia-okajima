import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eligibleUpdates, matchVideo, normalizeLocation } from '../../scripts/migrate-legacy-videos.mjs';

const relative = 'upload/videos/2025/09/example_video.mp4';
test('matches full normalized paths, never just basename or title', () => {
  assert.equal(normalizeLocation(`https://old.example/${relative}`), relative);
  assert.equal(normalizeLocation(encodeURIComponent(relative)), relative);
  assert.equal(normalizeLocation('../upload/videos/2025/09/example_video.mp4'), null);
  assert.equal(matchVideo(relative, [{ id: 1, video_location: 'upload/videos/2025/10/example_video.mp4' }]).kind, 'unmatched');
  assert.equal(matchVideo(relative, [{ id: 1, video_location: relative, vimeo: '' }]).id, '1');
});
test('ambiguous matches cannot produce an update', () => {
  const match = matchVideo(relative, [{ id: 1, video_location: relative }, { id: 2, video_location: relative }]);
  assert.equal(match.kind, 'ambiguous');
  assert.deepEqual(eligibleUpdates([{ match, status: 'ready', vimeoId: '123' }]), []);
});
test('only matched, processed videos are eligible; retain previous value for future concurrency check', () => {
  const item = { relative, match: { kind: 'matched', id: '1', previousVimeo: '456' }, status: 'ready', vimeoId: '123' };
  assert.deepEqual(eligibleUpdates([item, { ...item, status: 'uploading' }, { ...item, status: 'processing-error' }, { ...item, match: { kind: 'unmatched' } }]), [{ id: '1', vimeo: '123', previousVimeo: '456', video_location: relative }]);
});
