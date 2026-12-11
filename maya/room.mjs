import {randomInt} from 'node:crypto';

// A short-lived shared room for the looping rooftop film on the staging instance.
const viewers = new Map();
const comments = [];
const startedAt = Date.now();
let hearts = 0;

export function leaveRoom(session) {
  viewers.delete(session);
}

export function visitRoom(session, action, message, now = Date.now()) {
  for (const [id, guest] of viewers) {
    if (now - guest.lastSeen > 30000) viewers.delete(id);
  }
  while (comments.length && now - comments[0].at > 600000) comments.shift();
  if (action === 'leave') {
    leaveRoom(session);
  } else {
    const guest = viewers.get(session) || {name: 'Guest ' + randomInt(1000, 10000)};
    guest.lastSeen = now;
    viewers.set(session, guest);
    if (action === 'heart') hearts++;
    if (action === 'comment') {
      comments.push({name: guest.name, text: message, at: now});
      if (comments.length > 30) comments.shift();
    }
  }
  return {viewers: viewers.size, hearts, comments: comments.slice(-12), elapsedMs: now - startedAt};
}
