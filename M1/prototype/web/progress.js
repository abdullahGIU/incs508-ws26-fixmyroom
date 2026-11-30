// F3 — repair progress tracking (R07–R09).
const dateText = value => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// R07 — shown to the head caretaker on a Scheduled request.
export function startWorkControl({ ticket, api, reference, done }) {
  if (ticket.status !== 'Scheduled') return null;
  const error = el('p', { className: 'staff-error', role: 'alert', hidden: true });
  const start = el('button', { type: 'button', className: 'action', textContent: 'Start work' });
  start.addEventListener('click', async () => {
    start.disabled = true;
    error.hidden = true;
    try {
      const result = await api('tickets/' + ticket.id + '/start', 'PUT');
      await done(reference(ticket) + ' · ' + result.ticketStatus + ' since ' + dateText(result.startedAt) + '.');
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
      start.disabled = false;
    }
  });
  return el('section', { className: 'staff progress', ariaLabel: 'Repair progress' },
    el('h3', { textContent: 'Repair progress' }),
    el('p', { className: 'hint', textContent: 'Record the start when the caretaker or contractor begins the repair. The reporter and followers will see “In progress”.' }),
    start, error);
}

// R08 — the progress line shown on a request's details.
export function progressText(ticket) {
  if (ticket.started_at) return dateText(ticket.started_at) + (ticket.started_by ? ' · recorded by ' + ticket.started_by : '');
  return ticket.status === 'Closed' ? 'Not recorded' : 'Not started yet';
}

// R08 — the short line shown in a resident's request list once work has started.
export function progressMeta(ticket) {
  return ticket.started_at && ticket.status === 'In progress' ? 'Work started ' + dateText(ticket.started_at) : '';
}

// R09 — a full reference typed into the search box is checked on the server, so a
// private-room ticket of another resident answers exactly like an unknown reference.
export const fullReference = value => {
  const match = value.trim().toUpperCase().match(/^FMR-(\d{1,6})$/);
  return match ? Number(match[1]) : null;
};
