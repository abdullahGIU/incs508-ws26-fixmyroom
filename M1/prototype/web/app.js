import { bindReportDialog } from './report.js';
import { staffControls, visitText } from './schedule.js';
import { startWorkControl, progressText, progressMeta, fullReference } from './progress.js';
import { closureText, closureMeta, finishWorkControl, residentConfirmControl } from './closure.js';

const byId = id => document.getElementById(id);
const identity = byId('identity');
let data, selected, filter, version = 0;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(text, className, action) {
  const node = element('button', text, className);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}
const reference = ticket => 'FMR-' + String(ticket.id).padStart(4, '0');
const dateText = value => new Date(value).toLocaleString(undefined, {dateStyle:'medium', timeStyle:'short'});
function badge(status) {
  const variant = status === 'Closed'
    ? 'closed'
    : status === 'Awaiting confirmation'
      ? 'awaiting'
      : status === 'In progress'
        ? 'progress'
        : status === 'Scheduled'
          ? 'scheduled'
          : '';
  return element('span', status, 'badge ' + variant);
}
function waiting(value) {
  const hours = Math.max(0, Math.floor((Date.now() - new Date(value)) / 3600000));
  return hours < 24 ? 'waiting ' + hours + ' h' : 'waiting ' + Math.floor(hours / 24) + ' d ' + (hours % 24) + ' h';
}
function errorText(message) {
  byId('error').textContent = message;
  byId('error').hidden = !message;
}
async function api(path, method = 'GET', fields) {
  const headers = { 'X-Demo-User': identity.value };
  if (fields) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/' + path, { method, headers, body: JSON.stringify(fields) });
  const result = await response.json();
  if (!response.ok) {
    const err = Error(result.error || 'Request failed.');
    err.status = response.status;
    throw err;
  }
  return result;
}
async function refresh() {
  const current = ++version;
  try {
    const result = await api('workspace');
    if (current !== version) return;
    data = result;
    errorText('');
    draw();
  } catch (err) {
    if (current === version) errorText(err.message);
  }
}
function draw() {
  const manager = data.user.role === 'Management';
  const tickets = data.tickets || [];
  const counts = manager ? data.counts : null;
  const total = manager ? counts.reduce((sum,row) => sum+row.total, 0) : tickets.length;
  const closed = manager ? (counts.find(row => row.status === 'Closed')?.total || 0) : tickets.filter(t => t.status === 'Closed').length;
  byId('role').textContent = data.user.role + ' workspace';
  byId('title').textContent = manager ? 'Maintenance overview' : 'Maintenance requests';
  byId('report-open').hidden = data.user.role !== 'Resident';
  byId('summary').replaceChildren(...[[total,'Total requests'],[total-closed,'Open'],[closed,'Closed']].map(([value,label]) => {
    const card = element('div', undefined, 'stat');
    card.append(element('strong',value),element('span',label));
    return card;
  }));
  const reportPanel = byId('maintenance-report');
  reportPanel.hidden = !manager;
  byId('workspace').hidden = manager;
  if (manager) return;
  const filters = data.user.role === 'Resident'
    ? ['All visible', 'Reported by me', 'Following']
    : data.user.role === 'Caretaker'
      ? ['Assigned to me', 'Open', 'Closed']
      : ['Work queue', 'All visible', 'Open', 'Closed'];
  if (!filters.includes(filter)) filter = filters[0];
  byId('filters').replaceChildren(...filters.map(name => {
    const node = button(name,'filter',() => { filter=name; selected=null; draw(); byId('filters').querySelector('[aria-pressed=true]').focus(); });
    node.setAttribute('aria-pressed',String(filter === name));
    return node;
  }));
  const queue = data.queue || [];
  let visible = tickets.filter(t => {
    if (!reference(t).includes(byId('find-ref').value.trim().toUpperCase())) return false;
    if (filter === 'Work queue') return queue.includes(t.id);
    if (filter === 'Reported by me') return t.reporter === data.user.id;
    if (filter === 'Following') return t.following;
    if (filter === 'Open') return t.status !== 'Closed';
    if (filter === 'Closed') return t.status === 'Closed';
    return true;
  });
  // F2: the server orders the queue (urgent first, then oldest first).
  if (filter === 'Work queue') visible.sort((a,b) => queue.indexOf(a.id) - queue.indexOf(b.id));
  const active = visible.find(t => t.id === selected) || visible[0];
  selected = active?.id;
  const rows = visible.map(t => {
    const node = button('','ticket',() => {
      selected=t.id; draw();
      byId('list').querySelector('[aria-pressed=true]').focus();
      if (matchMedia('(max-width:760px)').matches) byId('detail').scrollIntoView({block:'start'});
    });
    node.setAttribute('aria-pressed',String(t.id === selected));
    const head = element('div',undefined,'ticket-head');
    const tags = element('span',undefined,'tags');
    if (t.priority === 'Urgent' && t.status !== 'Closed') tags.append(element('span','Urgent','badge urgent'));
    tags.append(badge(t.status));
    head.append(element('span',reference(t),'ref'),tags);
    node.append(head,element('strong',t.title),element('span',t.building+' / '+t.location,'location'));
    if (filter === 'Work queue') {
      node.append(element('span',t.priority + ' · ' + waiting(t.submitted_at),'queue-meta'));
    }
    const meta = closureMeta(t) || progressMeta(t);
    if (meta && filter !== 'Work queue') node.append(element('span',meta,'queue-meta'));
    return node;
  });
  byId('list').replaceChildren(...(rows.length ? rows : [element('p','No requests in this view.','empty')]));
  showDetail(active);
}
function showDetail(t) {
  const panel = byId('detail');
  panel.replaceChildren();
  if (!t) { panel.append(element('p','Choose another filter to view requests.','empty')); return; }
  const head = element('div',undefined,'detail-head');
  head.append(element('span',reference(t),'ref'),badge(t.status));
  const grid = element('dl');
  for (const [label,value] of [
    ['Building',t.building],['Location',t.location],['Access',t.shared?'Shared area':'Private room'],
    ['Priority',t.priority],['Reported',dateText(t.submitted_at)],['Assigned to',t.assignee || 'Unassigned'],
    ['Visit window',t.visit_start ? visitText(t) : 'Not scheduled'],['Work started',progressText(t)],
    ['Closed',closureText(t)]
  ]) {
    const group = element('div');
    const dd = element('dd',value);
    if (label === 'Closed' && t.closed_at) dd.title = t.closed_at;
    group.append(element('dt',label),dd);
    grid.append(group);
  }
  panel.append(head,element('h2',t.title),element('p',t.description,'description'),grid);
  const done = async message => {
    selected = t.id;
    const confirmation = byId('confirmation');
    confirmation.textContent = message;
    confirmation.hidden = false;
    await refresh();
  };
  const onConflict = async message => {
    selected = t.id;
    byId('confirmation').hidden = true;
    await refresh();
    errorText(message);
  };
  if (data.user.role === 'Head caretaker') {
    const progress = startWorkControl({ ticket: t, api, reference, done });
    if (progress) panel.append(progress);
    const completion = finishWorkControl({ ticket: t, user: data.user, workers: data.workers, api, reference, done, onConflict });
    if (completion) panel.append(completion);
    panel.append(staffControls({ ticket: t, workers: data.workers, api, reference, done }));
  }
  if (data.user.role === 'Caretaker') {
    const completion = finishWorkControl({ ticket: t, user: data.user, api, reference, done, onConflict });
    if (completion) panel.append(completion);
  }
  if (data.user.role === 'Resident') {
    const confirmationControl = residentConfirmControl({ ticket: t, user: data.user, api, reference, done, onConflict });
    if (confirmationControl) panel.append(confirmationControl);
  }
  if (data.user.role === 'Resident' && t.shared && t.reporter !== data.user.id && (t.following || t.status !== 'Closed')) {
    const follow = button(t.following?'Unfollow request':'Follow request','action',async () => {
      follow.disabled = true;
      const user = identity.value;
      try {
        await api('tickets/'+t.id+'/follow',t.following?'DELETE':'PUT');
        if (identity.value !== user) return;
        await refresh();
        byId('notice').textContent = reference(t)+(t.following?' removed from Following.':' added to Following.');
        (panel.querySelector('button') || byId('filters').querySelector('[aria-pressed=true]'))?.focus();
      } catch (err) { if (identity.value === user) errorText(err.message); follow.disabled=false; }
    });
    panel.append(follow);
  }
}
let reportVersion = 0;
identity.addEventListener('change',() => {
  reportVersion++;
  byId('maintenance-report').hidden = true;
  sessionStorage.setItem('fixmyroom.user',identity.value);
  filter=null; selected=null;
  byId('find-ref').value='';
  byId('report-results').hidden=true;
  byId('maintenance-report-error').hidden=true;
  byId('report-open').hidden=true;
  byId('confirmation').hidden=true;
  byId('workspace').hidden=true; byId('summary').replaceChildren();
  refresh();
});
byId('report-range').addEventListener('submit', async event => {
  event.preventDefault();
  const requestVersion = ++reportVersion;
  const from = byId('report-from').value;
  const to = byId('report-to').value;
  const error = byId('maintenance-report-error');
  error.hidden = true;
  byId('report-results').hidden = true;
  if (!from || !to) {
    error.textContent = 'Choose both a start date and an end date.';
    error.hidden = false;
    return;
  }
  if (to < from) {
    error.textContent = 'Correct the dates: the end date is earlier than the start date.';
    error.hidden = false;
    return;
  }
  try {
    const result = await api('reports/maintenance?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to));
    if (requestVersion !== reportVersion) return;
    byId('report-period').textContent = result.from + ' to ' + result.to + ' (UTC)';
    byId('report-count').textContent = String(result.count);
    byId('report-average').textContent = result.averageHours === null
      ? 'No closed requests'
      : (Number.isInteger(result.averageHours) ? String(result.averageHours) : result.averageHours.toFixed(2)) + ' hours';
    byId('report-results').hidden = false;
  } catch (err) {
    if (requestVersion !== reportVersion) return;
    error.textContent = err.message;
    error.hidden = false;
  }
});
byId('find-ref').addEventListener('input', () => { errorText(''); draw(); });
byId('find-ref').addEventListener('keydown', async event => {
  if (event.key !== 'Enter') return;
  const input = event.currentTarget;
  const query = input.value;
  const id = fullReference(query);
  if (id === null) return;
  event.preventDefault();
  const workspaceVersion = version;
  const previousFilter = filter;
  const stillCurrent = () => version === workspaceVersion && input.value === query && filter === previousFilter;
  try {
    const { ticket } = await api('tickets/' + id);
    if (!stillCurrent()) return;
    const index = data.tickets.findIndex(t => t.id === ticket.id);
    if (index === -1) data.tickets.push(ticket);
    else data.tickets[index] = ticket;
    input.value = reference(ticket);
    filter = data.user.role === 'Caretaker' ? 'Assigned to me' : 'All visible';
    selected = ticket.id;
    errorText('');
    draw();
  } catch (err) {
    if (stillCurrent()) errorText(query.trim().toUpperCase() + ': ' + err.message);
  }
});
bindReportDialog({
  getWorkspace: () => data, api, reference,
  async showResult(id, nextFilter, message) {
    selected = id;
    filter = nextFilter;
    byId('find-ref').value = '';
    const confirmation = byId('confirmation');
    confirmation.textContent = message;
    confirmation.hidden = false;
    await refresh();
  }
});
try {
  const users = await api('users');
  for (const user of users) identity.add(new Option(user.name+' · '+user.role,user.id));
  const saved = sessionStorage.getItem('fixmyroom.user');
  if (users.some(u=>u.id===saved)) identity.value=saved;
  await refresh();
} catch (err) { errorText(err.message); }
