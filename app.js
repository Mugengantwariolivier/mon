const $ = (q)=>document.querySelector(q);
const $$ = (q)=>document.querySelectorAll(q);
$('#year').textContent = new Date().getFullYear();

// Tabs
$$('.tab-btn').forEach(btn=>btn.addEventListener('click',()=>{
  $$('.tab-btn').forEach(b=>b.classList.remove('active'));
  $$('.tab-section').forEach(s=>s.classList.remove('active'));
  btn.classList.add('active');
  $('#'+btn.dataset.tab).classList.add('active');
}));
document.querySelector('.tab-btn').classList.add('active');

function fmt(n){ return Number(n).toLocaleString(); }
function today(){ return new Date().toISOString().slice(0,10); }

async function loadDashboard(){
  const res = await fetch('/api/dashboard');
  const d = await res.json();
  $('#kpi-in').textContent = fmt(d.todayIn);
  $('#kpi-out').textContent = fmt(d.todayOut);
  $('#kpi-total').textContent = fmt(d.totalStock);
  const tbody = $('#stock-table tbody');
  tbody.innerHTML = d.items.map(i=>`<tr><td>${i.name}</td><td>${i.code||''}</td><td>${Number(i.price).toFixed(2)}</td><td>${fmt(i.stock||0)}</td></tr>`).join('');
}

async function loadItems(){
  const res = await fetch('/api/items');
  const items = await res.json();
  const tbody = $('#items-table tbody');
    tbody.innerHTML = items.map(i=>`<tr>
    <td>${i.id}</td>
    <td><input value="${i.name}" data-id="${i.id}" data-field="name"></td>
    <td><input value="${i.code||''}" data-id="${i.id}" data-field="code"></td>
    <td><input type="number" step="0.01" value="${i.price}" data-id="${i.id}" data-field="price"></td>
    <td>${i.date_registered}</td>
    <td>${i.seller_username||'-'}</td>
    <td>
      <button data-action="save" data-id="${i.id}">Save</button>
      <button data-action="delete" data-id="${i.id}">Delete</button>
    </td>
  </tr>`).join('');
const opts = items.map(i=>`<option value="${i.id}" data-price="${i.price}">${i.name}</option>`).join('');
  $('#stock-in-item').innerHTML = opts;
  $('#sell-item').innerHTML = opts;
  $('#sell-item').addEventListener('change',()=>{
    const sel = $('#sell-item');
    const price = sel.options[sel.selectedIndex].dataset.price;
    $('#sell-price').value = price || 0;
  });
}

$('#add-item-form').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const name = $('#item-name').value.trim();
  const code = $('#item-code').value.trim();
  const price = Number($('#item-price').value||0);
  if(!name){ alert('Name required'); return; }
  await fetch('/api/items', { method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer ' + getToken() }, body: JSON.stringify({name, code, price}) });
  e.target.reset();
  await loadItems(); await loadDashboard();
});

$('#items-table').addEventListener('click', async (e)=>{
  const btn = e.target.closest('button'); if(!btn) return;
  const id = btn.dataset.id;
  if(btn.dataset.action==='delete'){
    if(confirm('Delete item?')){ await fetch('/api/items/'+id,{method:'DELETE'}); await loadItems(); await loadDashboard(); }
  }
  if(btn.dataset.action==='save'){
    const rowInputs = Array.from($('#items-table').querySelectorAll(`input[data-id="${id}"]`));
    const payload = {}; rowInputs.forEach(inp=>payload[inp.dataset.field] = inp.type==='number'? Number(inp.value): inp.value);
    await fetch('/api/items/'+id,{method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)});
    await loadItems(); await loadDashboard();
  }
});

$('#stock-in-date').value = today();
async function loadStockIn(date=''){
  const res = await fetch('/api/stock-in'+(date?`?date=${date}`:''));
  const rows = await res.json();
  const tbody = $('#stock-in-table tbody');
  tbody.innerHTML = rows.map(r=>`<tr><td>${r.date}</td><td>${r.name}</td><td>${r.code||''}</td><td>${fmt(r.qty)}</td></tr>`).join('');
}
$('#stock-in-form').addEventListener('submit', async (e)=>{
  e.preventDefault();
  await fetch('/api/stock-in',{method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({
    item_id: Number($('#stock-in-item').value),
    qty: Number($('#stock-in-qty').value),
    date: $('#stock-in-date').value || today()
  })});
  e.target.reset(); $('#stock-in-date').value = today();
  await loadStockIn(); await loadDashboard();
});

$('#sell-date').value = today();
async function loadStockOut(date=''){
  const res = await fetch('/api/stock-out'+(date?`?date=${date}`:''));
  const rows = await res.json();
  const tbody = $('#stock-out-table tbody');
  tbody.innerHTML = rows.map(r=>`<tr><td>${r.date}</td><td>${r.name}</td><td>${r.client_name||''}</td><td>${Number(r.unit_price).toFixed(2)}</td><td>${fmt(r.qty)}</td><td>${Number(r.total).toFixed(2)}</td></tr>`).join('');
}
$('#sell-form').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const unit_price = Number($('#sell-price').value||0);
  const qty = Number($('#sell-qty').value||0);
  await fetch('/api/stock-out',{method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({
    item_id: Number($('#sell-item').value),
    client_name: $('#sell-client').value.trim(),
    unit_price, qty,
    date: $('#sell-date').value || today()
  })});
  e.target.reset(); $('#sell-date').value = today();
  await loadStockOut(); await loadDashboard();
});

$('#report-date').value = today();
$('#run-report').addEventListener('click', async ()=>{
  const d = $('#report-date').value || today();
  const res = await fetch('/api/report?date='+d);
  const r = await res.json();
  $('#report-summary').textContent = `Date: ${r.date} — Bought: ${fmt(r.totalBought)} | Sold: ${fmt(r.totalSold)} | Revenue: ${Number(r.revenue).toFixed(2)}`;
  $('#report-in-table tbody').innerHTML = r.stockIn.map(x=>`<tr><td>${x.name}</td><td>${fmt(x.qty)}</td></tr>`).join('');
  $('#report-out-table tbody').innerHTML = r.stockOut.map(x=>`<tr><td>${x.name}</td><td>${x.client_name||''}</td><td>${fmt(x.qty)}</td><td>${Number(x.total).toFixed(2)}</td></tr>`).join('');
});

loadItems().then(()=>{ loadStockIn(); loadStockOut(); loadDashboard(); });
