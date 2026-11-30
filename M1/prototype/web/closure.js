// F4 — repair confirmation and closure (R10–R12).
const dateText = value => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function closureText(ticket) {
  if (ticket.closed_at) return dateText(ticket.closed_at);
  return ticket.status === 'Awaiting confirmation' ? 'Awaiting confirmation' : 'Not closed yet';
}

export function closureMeta(ticket) {
  if (ticket.status === 'Awaiting confirmation') return 'Awaiting confirmation from reporter';
  if (ticket.status === 'Closed' && ticket.closed_at) return 'Closed ' + dateText(ticket.closed_at);
  return '';
}

// R10 — shown on an In progress request to the assigned caretaker, or to the
// head caretaker when the job is assigned to an external contractor.
export function finishWorkControl({ ticket, user, workers = [], api, reference, done, onConflict }) {
  if (ticket.status !== 'In progress') return null;
  const actorName = user.worker_name || user.name;
  const assignedWorker = workers.find(w => w.name === ticket.assignee);
  const isAssignedCaretaker = (user.role === 'Caretaker' || user.role === 'Head caretaker') &&
    ticket.assignee === actorName && (!assignedWorker || assignedWorker.kind === 'Caretaker');
  const isHeadForContractor = user.role === 'Head caretaker' && assignedWorker?.kind === 'Contractor';

  if (!isAssignedCaretaker && !isHeadForContractor) {
    if (user.role === 'Head caretaker' && ticket.assignee) {
      return el('section', { className: 'staff closure', ariaLabel: 'Repair completion' },
        el('h3', { textContent: 'Repair completion' }),
        el('p', {
          className: 'hint',
          textContent: 'Assigned to ' + ticket.assignee + '. Only the assigned caretaker can mark this repair finished.'
        }));
    }
    return null;
  }

  const error = el('p', { className: 'staff-error', role: 'alert', hidden: true });
  const finish = el('button', { type: 'button', className: 'action', textContent: 'Mark repair finished' });
  finish.addEventListener('click', async () => {
    finish.disabled = true;
    error.hidden = true;
    try {
      const result = await api('tickets/' + ticket.id + '/finish', 'PUT');
      await done(reference(ticket) + ' · ' + result.ticketStatus + '.');
    } catch (err) {
      if (err.status === 409 && onConflict) {
        await onConflict(err.message);
        return;
      }
      error.textContent = err.message;
      error.hidden = false;
      finish.disabled = false;
    }
  });

  const hint = isHeadForContractor
    ? 'Record when ' + ticket.assignee + ' finishes the repair. The reporting resident will be asked to confirm.'
    : 'Mark the repair finished when your work is complete. The reporting resident will be asked to confirm.';
  return el('section', { className: 'staff closure', ariaLabel: 'Repair completion' },
    el('h3', { textContent: 'Repair completion' }),
    el('p', { className: 'hint', textContent: hint }),
    finish,
    error);
}

// R11 / R12 — shown to the original reporting resident while a request is Awaiting confirmation.
export function residentConfirmControl({ ticket, user, api, reference, done, onConflict }) {
  if (user.role !== 'Resident' || ticket.status !== 'Awaiting confirmation') return null;
  if (ticket.reporter !== user.id) {
    return el('section', { className: 'staff closure', ariaLabel: 'Repair confirmation' },
      el('h3', { textContent: 'Repair confirmation' }),
      el('p', {
        className: 'hint',
        textContent: 'Awaiting confirmation from ' + (ticket.reporter_name || 'the reporting resident') +
          '. Only the original reporter can confirm or reopen this request.'
      }));
  }

  const error = el('p', { className: 'staff-error', role: 'alert', hidden: true });
  const fixed = el('button', { type: 'button', className: 'action', textContent: 'Fixed' });
  const broken = el('button', { type: 'button', className: 'seg', textContent: 'Still broken' });

  async function submit(outcome) {
    fixed.disabled = true;
    broken.disabled = true;
    error.hidden = true;
    try {
      const result = await api('tickets/' + ticket.id + '/confirm', 'PUT', {
        outcome, confirmationRound: ticket.confirmation_round
      });
      const message = result.ticketStatus === 'Closed'
        ? reference(ticket) + ' · Closed at ' + dateText(result.closedAt) + '.'
        : reference(ticket) + ' · Returned to ' + result.ticketStatus + ' for further repair.';
      await done(message);
    } catch (err) {
      if (err.status === 409 && onConflict) {
        await onConflict(err.message);
        return;
      }
      error.textContent = err.message;
      error.hidden = false;
      fixed.disabled = false;
      broken.disabled = false;
    }
  }

  fixed.addEventListener('click', () => submit('Fixed'));
  broken.addEventListener('click', () => submit('Still broken'));

  return el('section', { className: 'staff closure', ariaLabel: 'Confirm repair' },
    el('h3', { textContent: 'Confirm repair' }),
    el('p', {
      className: 'hint',
      textContent: 'Check whether the fault is resolved. Confirming Fixed closes the request; Still broken returns it to In progress.'
    }),
    el('div', { className: 'closure-actions' }, fixed, broken),
    error);
}
