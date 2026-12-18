// The protected preview supplies synthetic messages and keeps changes in the tab.
export function makeMailSimulation(initial) {
  const messages = initial.map(message => ({ ...message, folder: 'inbox' }));
  let sequence = messages.length;
  const unreadCount=()=>messages.filter(m=>m.folder==='inbox'&&!m.seen).length;
  return async function simulate(path, body) {
    const url = new URL(path, 'https://preview.invalid/');
    const folder = url.searchParams.get('folder') || 'inbox';
    if (url.pathname === '/inbox') {
      const query = (url.searchParams.get('q') || '').toLowerCase().trim();
      const filters = query.split(/\s+/);
      return {
        folder, before: null, unreadCount:unreadCount(),
        messages: messages.filter(message => message.folder === folder && filters.every(term => {
          if (term === 'is:read') return message.seen;
          if (term === 'is:unread') return !message.seen;
          if (term === 'is:starred') return message.starred;
          return [message.name, message.from, message.subject, message.to].join(' ').toLowerCase().includes(term);
        })).map(({ attachments, text, ...summary }) => summary),
      };
    }
    if (url.pathname === '/unread') return {unreadCount:unreadCount()};
    if (url.pathname === '/message') {
      const message = messages.find(m => m.uid === url.searchParams.get('uid') && m.folder === folder);
      if (!message) throw Error('Sample message not found.');
      return { ...message };
    }
    if (url.pathname === '/action') {
      const message = messages.find(m => m.uid === body.uid && m.folder === body.folder);
      if (!message) throw Error('Sample message not found.');
      switch (body.action) {
        case 'read': case 'unread': message.seen = body.action === 'read'; break;
        case 'star': case 'unstar': message.starred = body.action === 'star'; break;
        case 'inbox': case 'archive': case 'spam': case 'trash': message.folder = body.action; break;
        default: throw Error('This action is unavailable in the sample mailbox.');
      }
      return { ok: true, unreadCount:unreadCount() };
    }
    if (url.pathname === '/send') {
      messages.unshift({
        uid: String(++sequence), uidValidity: '1', folder: 'sent', seen: true,
        from: 'preview@example.test', replyTo: 'preview@example.test', name: 'Sample mailbox',
        to: body.to, cc: body.cc, subject: body.subject, text: body.text,
        attachments: body.attachments || [], date: new Date().toISOString(),
      });
      return { ok: true, simulated: true };
    }
    if (url.pathname === '/handled') {
      const uid = String(body.reference).split(':').at(-1);
      const message = messages.find(m => m.uid === uid);
      if (message) message.seen = true;
      return { ok: true, unreadCount:unreadCount() };
    }
    if (url.pathname === '/activity') return { summary: [], activity: [], periodDays: 7 };
    throw Error('This operation is unavailable in the sample mailbox.');
  };
}
