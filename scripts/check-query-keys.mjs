// scripts/check-query-keys.mjs
// ────────────────────────────────────────────────────────────────────────────
// Regression check for React Query key shapes.
//
// Bug this guards against (B2): the comments invalidate key used to be
// `['comments', postId]` while the list query key was
// `['comments', 'list', { postId, ... }]`. React Query matches query keys by
// PREFIX, so the invalidate fired but matched nothing — the comment list
// never refreshed after publishing or deleting a comment.
//
// The check asserts BOTH directions:
//   1. the current key shape does prefix-match what the mutations invalidate
//   2. the OLD broken shape does NOT (so the check itself still has teeth)
//
// Uses jiti (already in node_modules) to load the TS source — same pattern as
// scripts/smoke-auth.mjs.
// ────────────────────────────────────────────────────────────────────────────

import jitiFactory from 'jiti';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

const jiti = jitiFactory(import.meta.url, { interopDefault: true, esmResolve: true });
const { commentKeys, postDetailKey } = jiti(path.join(projectRoot, 'hooks/queryKeys.ts'));

// Verbatim port of React Query's `partialMatchKey` (packages/query-core).
function partialMatchKey(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    return Object.keys(b).every((key) => partialMatchKey(a[key], b[key]));
  }
  return false;
}

let failures = 0;
function check(label, actual, expected) {
  const ok = actual === expected;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : ` (expected ${expected}, got ${actual})`}`);
}

const POST = 7;
const OTHER_POST = 8;
const invalidateKey = commentKeys.allForPost(POST);

// 1. The invalidate key must prefix-match the top-level list query.
check(
  'invalidate matches top-level list query',
  partialMatchKey(commentKeys.list(POST, 1, 20), invalidateKey),
  true,
);

// 2. …and every expanded reply list for the same post.
check(
  'invalidate matches reply query',
  partialMatchKey(commentKeys.replies(POST, 42), invalidateKey),
  true,
);

// 3. It must NOT bleed into another post's comments.
check(
  'invalidate does not match another post list',
  partialMatchKey(commentKeys.list(OTHER_POST, 1, 20), invalidateKey),
  false,
);
check(
  'invalidate does not match another post replies',
  partialMatchKey(commentKeys.replies(OTHER_POST, 42), invalidateKey),
  false,
);

// 4. The post detail key keeps its shape and is covered by the 'posts' prefix.
check('postDetailKey shape', JSON.stringify(postDetailKey(POST)), JSON.stringify(['posts', 'detail', POST]));
check('postDetailKey matches posts prefix', partialMatchKey(postDetailKey(POST), ['posts']), true);

// 5. The OLD broken shape must still fail — otherwise this check has no teeth
//    and a regression would slip through silently.
const oldListKey = ['comments', 'list', { postId: POST, page: 1, pageSize: 20 }];
const oldInvalidateKey = ['comments', POST];
check(
  'OLD broken key shape is rejected (guard has teeth)',
  partialMatchKey(oldListKey, oldInvalidateKey),
  false,
);

console.log(
  failures === 0
    ? '\nAll query-key checks passed.'
    : `\n${failures} query-key check(s) FAILED.`,
);
process.exit(failures === 0 ? 0 : 1);
