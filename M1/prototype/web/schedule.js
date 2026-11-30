// F2 — head caretaker controls: set priority, assign a caretaker or contractor, choose a visit window.
const pad = n => String(n).padStart(2, '0');
const localDate = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const localTime = d => pad(d.getHours()) + ':' + pad(d.getMinutes());

export function visitText(t) {
  const start = new Date(t.visit_start), end = new Date(t.visit_end);
  return start.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) +
    ', ' + localTime(start) + '–' + localTime(end);
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function staffControls({ ticket, workers, api, reference, done }) {
  const box = el('section', { className: 'staff', ariaLabel: 'Prioritize and schedule' });
  const editable = ['Received', 'Scheduled'].includes(ticket.status);
  if (!editable) {
    box.append(el('p', { className: 'empty', textContent:
      ticket.status === 'Closed'
        ? 'This request is closed.'
        : ticket.status === 'Awaiting confirmation'
          ? 'Awaiting resident confirmation, so priority and schedule are locked.'
          : 'Work has started, so priority and schedule are locked.' }));
    return box;
  }
  const error = el('p', { className: 'staff-error', role: 'alert', hidden: true });
  const fail = message => { error.textContent = message; error.hidden = !message; };
  const lock = on => box.querySelectorAll('button, input, select').forEach(c => { c.disabled = on; });
  async function run(action) {
    fail(''); lock(true);
    try { await done(await action()); }
    catch (err) { fail(err.message); lock(false); }
  }

  // Priority (urgent or standard)
  const priority = el('div', { className: 'segmented', role: 'group', ariaLabel: 'Priority' });
  for (const value of ['Urgent', 'Standard']) {
    const option = el('button', { type: 'button', textContent: value, className: value === 'Urgent' ? 'seg urgent' : 'seg' });
    option.setAttribute('aria-pressed', String(ticket.priority === value));
    option.addEventListener('click', () => {
      if (ticket.priority === value) return;
      run(async () => {
        await api('tickets/' + ticket.id + '/priority', 'PUT', { priority: value });
        return reference(ticket) + ' marked ' + value + '.';
      });
    });
    priority.append(option);
  }

  // Assignment and visit window
  const worker = el('select', { name: 'worker', required: true }, new Option('Choose who will repair it', ''));
  for (const kind of ['Caretaker', 'Contractor']) {
    const group = el('optgroup', { label: kind + 's' });
    for (const w of workers.filter(w => w.kind === kind)) group.append(new Option(w.name + ' · ' + w.trade, w.id));
    worker.append(group);
  }
  const current = workers.find(w => w.name === ticket.assignee);
  if (ticket.status === 'Scheduled' && current) worker.value = current.id;

  const now = new Date();
  const start = ticket.visit_start ? new Date(ticket.visit_start) : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9);
  const end = ticket.visit_end ? new Date(ticket.visit_end) : new Date(start.getTime() + 2 * 3600000);
  const date = el('input', { type: 'date', name: 'date', required: true, value: localDate(start), min: localDate(now) });
  const from = el('input', { type: 'time', name: 'from', required: true, value: localTime(start), step: 900 });
  const to = el('input', { type: 'time', name: 'to', required: true, value: localTime(end), step: 900 });
  const label = (text, control) => el('label', {}, el('span', { textContent: text }), control);
  const form = el('form', { className: 'schedule-form' },
    label('Assign to', worker),
    el('div', { className: 'window' }, label('Visit date', date), label('From', from), label('To', to)),
    el('button', { type: 'submit', className: 'action',
      textContent: ticket.status === 'Scheduled' ? 'Reschedule repair' : 'Schedule repair' }));
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!worker.value) return fail('Choose a caretaker or contractor.');
    const visitStart = new Date(date.value + 'T' + from.value), visitEnd = new Date(date.value + 'T' + to.value);
    if (isNaN(visitStart) || isNaN(visitEnd)) return fail('Choose a visit date, start time and end time.');
    run(async () => {
      const result = await api('tickets/' + ticket.id + '/schedule', 'PUT',
        { worker: worker.value, visitStart: visitStart.toISOString(), visitEnd: visitEnd.toISOString() });
      return reference(ticket) + ' · ' + result.ticketStatus + ' with ' + result.assignee + ', ' +
        visitText({ visit_start: visitStart, visit_end: visitEnd }) + '.';
    });
  });

  box.append(el('h3', { textContent: 'Priority' }), priority,
    el('h3', { textContent: ticket.status === 'Scheduled' ? 'Change assignment' : 'Assign and schedule' }), form, error);
  return box;
}
