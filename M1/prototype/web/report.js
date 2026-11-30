export function bindReportDialog({ getWorkspace, api, reference, showResult }) {
  const dialog = document.querySelector('#report-dialog');
  const form = document.querySelector('#report-form');
  const { building, area, location, description } = form.elements;
  const error = document.querySelector('#report-error');
  const open = document.querySelector('#report-open');
  let snapshot, busy = false, previousFields, submission;

  function showError(message) {
    error.textContent = message;
    error.hidden = !message;
  }

  function updateMatches() {
    const shared = area.value === 'shared';
    document.querySelector('#location-label').textContent = shared ? 'Shared location' : 'Room number';
    const sharedTickets = shared ? snapshot.tickets.filter(t => t.shared && t.building === building.value) : [];
    const locations = [...new Set(sharedTickets.map(t => t.location))];
    document.querySelector('#known-locations').replaceChildren(...locations.map(name => new Option(name, name)));
    const normalized = value => value.trim().toLowerCase();
    const matches = sharedTickets.filter(t => t.status !== 'Closed' && normalized(t.location) === normalized(location.value));
    document.querySelector('#matches').hidden = matches.length === 0;
    document.querySelector('#match-list').replaceChildren(...matches.map(ticket => {
      const row = document.createElement('div');
      const text = document.createElement('span');
      text.textContent = reference(ticket) + ' · ' + ticket.title;
      const action = document.createElement('button');
      action.type = 'button';
      action.className = 'filter';
      const canFollow = ticket.reporter !== snapshot.user.id && !ticket.following;
      action.textContent = canFollow ? 'Follow this request' : 'View request';
      action.addEventListener('click', () => perform(async () => {
        if (canFollow) await api('tickets/' + ticket.id + '/follow', 'PUT');
        return [ticket.id, ticket.reporter === snapshot.user.id ? 'Reported by me' : 'Following',
          (canFollow ? 'Following ' : 'Viewing ') + reference(ticket) + '.'];
      }));
      row.append(text, action);
      return row;
    }));
  }

  async function perform(action) {
    if (busy) return;
    busy = true;
    showError('');
    const controls = [...form.querySelectorAll('button, input, select, textarea')];
    controls.forEach(control => { control.disabled = true; });
    try {
      const result = await action();
      dialog.close();
      await showResult(...result);
    } catch (err) {
      showError(err.message);
    } finally {
      controls.forEach(control => { control.disabled = false; });
      busy = false;
    }
  }

  open.addEventListener('click', async () => {
    form.reset();
    showError('');
    previousFields = '';
    snapshot = getWorkspace();
    const user = snapshot.user.id;
    building.replaceChildren(new Option('Select building', ''), ...snapshot.buildings.map(name => new Option(name, name)));
    updateMatches();
    dialog.showModal();
    // A report created in another tab should be discoverable here.
    try {
      const latest = await api('workspace');
      if (dialog.open && latest.user.id === user && snapshot.user.id === user) {
        snapshot = latest;
        updateMatches();
      }
    } catch {
      if (dialog.open) showError('Could not refresh existing requests. Reopen this form to try again.');
    }
  });
  building.addEventListener('change', updateMatches);
  for (const radio of area) radio.addEventListener('change', () => {
    location.value = '';
    updateMatches();
  });
  location.addEventListener('input', updateMatches);
  document.querySelector('#report-cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const fields = { building: building.value, shared: area.value === 'shared',
      location: location.value.trim(), description: description.value.trim() };
    if (!fields.location || !fields.description) {
      showError('Enter both a location and a description of the fault.');
      return;
    }
    const signature = JSON.stringify(fields);
    if (signature !== previousFields) {
      previousFields = signature;
      submission = crypto.randomUUID();
    }
    perform(async () => {
      const ticket = await api('tickets', 'POST', { ...fields, submission });
      return [ticket.id, 'Reported by me', reference(ticket) + ' submitted · ' + ticket.ticketStatus];
    });
  });
}
