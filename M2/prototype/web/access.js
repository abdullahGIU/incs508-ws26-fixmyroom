export function accessChoiceControl({ ticket, user, api, done, onConflict }) {
  if (ticket.shared || ticket.reporter !== user.id ||
      !['Received', 'Scheduled', 'In progress'].includes(ticket.status)) return null;

  const form = document.createElement('form');
  form.className = 'staff access';
  const heading = document.createElement('h3');
  heading.textContent = 'Room access';
  const scheduled = Boolean(ticket.assignee && ticket.visit_start && ticket.visit_end);
  const info = document.createElement('p');
  info.className = 'hint';
  info.textContent = scheduled
    ? ticket.assignee + ' · ' + new Date(ticket.visit_start).toLocaleString() +
      ' – ' + new Date(ticket.visit_end).toLocaleString() + '. Your choice applies to this visit only.'
    : 'Once a visit is scheduled, you can allow entry for that visit.';

  const choiceLabel = document.createElement('label');
  choiceLabel.textContent = 'Access preference';
  const choice = document.createElement('select');
  choice.add(new Option('Only when I am present'));
  const away = new Option('Staff may enter if I am out');
  away.disabled = !scheduled;
  choice.add(away);
  choice.value = ticket.access_choice;
  choiceLabel.append(choice);

  const noteLabel = document.createElement('label');
  noteLabel.textContent = 'Access note (optional, up to 200 characters)';
  const note = document.createElement('textarea');
  note.maxLength = 200;
  note.rows = 2;
  note.value = ticket.access_note || '';
  noteLabel.append(note);

  const save = document.createElement('button');
  save.type = 'submit';
  save.className = 'action';
  save.textContent = 'Save access';
  const error = document.createElement('p');
  error.className = 'staff-error';
  error.setAttribute('role', 'alert');
  error.hidden = true;
  form.append(heading, info, choiceLabel, noteLabel, save, error);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    save.disabled = true;
    error.hidden = true;
    try {
      await api('tickets/' + ticket.id + '/access', 'PUT', {
        choice: choice.value, note: note.value, visitRevision: ticket.visit_revision
      });
      if (form.isConnected) await done('Room-access preference saved.');
    } catch (err) {
      if (!form.isConnected) return;
      if (err.status === 409) return onConflict(err.message);
      error.textContent = err.message;
      error.hidden = false;
    } finally {
      save.disabled = false;
    }
  });
  return form;
}
