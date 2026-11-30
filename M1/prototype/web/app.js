import { bindReportDialog } from './report.js';

const byId = id => document.getElementById(id);
const identity = byId('identity');
let data, selected, filter = 'All visible', version = 0;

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
  const variant = status === 'Closed' ? 'closed' : status === 'In progress' ? 'progress' : '';
  return element('span', status, 'badge ' + variant);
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
  if (!response.ok) throw Error(result.error || 'Request failed.');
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
  byId('workspace').hidden = manager;
  if (manager) return;
  const filters = data.user.role === 'Resident' ? ['All visible','Reported by me','Following'] : ['All visible','Open','Closed'];
  byId('filters').replaceChildren(...filters.map(name => {
    const node = button(name,'filter',() => { filter=name; selected=null; draw(); byId('filters').querySelector('[aria-pressed=true]').focus(); });
    node.setAttribute('aria-pressed',String(filter === name));
    return node;
  }));
  const visible = tickets.filter(t => {
    if (!reference(t).includes(byId('find-ref').value.trim().toUpperCase())) return false;
    if (filter === 'Reported by me') return t.reporter === data.user.id;
    if (filter === 'Following') return t.following;
    if (filter === 'Open') return t.status !== 'Closed';
    if (filter === 'Closed') return t.status === 'Closed';
    return true;
  });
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
    head.append(element('span',reference(t),'ref'),badge(t.status));
    node.append(head,element('strong',t.title),element('span',t.building+' / '+t.location,'location'));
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
  for (const [label,value] of [['Building',t.building],['Location',t.location],['Access',t.shared?'Shared area':'Private room'],['Priority',t.priority],['Reported',dateText(t.submitted_at)],['Assigned to',t.assignee || 'Unassigned']]) {
    const group = element('div'); group.append(element('dt',label),element('dd',value)); grid.append(group);
  }
  panel.append(head,element('h2',t.title),element('p',t.description,'description'),grid);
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
identity.addEventListener('change',() => {
  sessionStorage.setItem('fixmyroom.user',identity.value);
  filter='All visible'; selected=null;
  byId('find-ref').value='';
  byId('report-open').hidden=true;
  byId('confirmation').hidden=true;
  byId('workspace').hidden=true; byId('summary').replaceChildren();
  refresh();
});
byId('find-ref').addEventListener('input', draw);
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
