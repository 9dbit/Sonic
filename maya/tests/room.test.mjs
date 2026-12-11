import test from 'node:test';
import assert from 'node:assert/strict';
import {visitRoom,leaveRoom} from '../room.mjs';

test('room members share reactions and comments while idle viewers and old comments expire', () => {
  const now = Date.now();
  assert.equal(visitRoom('a','watch','',now).viewers,1);
  assert.equal(visitRoom('b','watch','',now).viewers,2);
  assert.equal(visitRoom('a','watch','',now).viewers,2);
  visitRoom('a','comment','Great light.',now+1);
  const update = visitRoom('b','heart','',now+2);
  assert.equal(update.hearts,1);
  assert.equal(update.comments[0].text,'Great light.');
  assert.match(update.comments[0].name,/^Guest \d{4}$/);
  assert.equal(visitRoom('b','watch','',now+30002).viewers,1);
  assert.equal(visitRoom('b','watch','',now+600002).comments.length,0);
  leaveRoom('b');
  assert.equal(visitRoom('c','leave','',now+600003).viewers,0);
});
