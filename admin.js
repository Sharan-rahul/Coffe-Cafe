const adminTokenKey = 'coffeeCafeAdminToken';
let adminToken = sessionStorage.getItem(adminTokenKey);
const statuses = ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'];

function adminRequest(path, options = {}) {
  return CafeAPI.request(path, { ...options, token: adminToken });
}

function setMessage(elementId, message, isError = false) {
  const element = document.getElementById(elementId);
  element.textContent = message;
  element.className = isError ? 'form-message error-message' : 'form-message';
}

function addCell(row, value) {
  const cell = document.createElement('td');
  cell.textContent = value == null || value === '' ? '—' : String(value);
  row.append(cell);
  return cell;
}

function makeButton(label, callback, danger = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  if (danger) button.classList.add('admin-button-danger');
  button.addEventListener('click', callback);
  return button;
}

async function showDashboard() {
  document.getElementById('admin-login').hidden = true;
  document.getElementById('admin-dashboard').hidden = false;
  try {
    await Promise.all([loadStats(), loadOrders(), loadCustomers(), loadProducts(), loadBackups()]);
  } catch (error) {
    if (error.message.includes('session') || error.message.includes('authentication')) logout();
    else window.alert(error.message);
  }
}

function logout() {
  adminToken = null;
  sessionStorage.removeItem(adminTokenKey);
  document.getElementById('admin-dashboard').hidden = true;
  document.getElementById('admin-login').hidden = false;
}

async function loadStats() {
  const stats = await adminRequest('/dashboard/stats');
  const tiles = [
    ['Total orders', stats.total_orders],
    ["Today's orders", stats.todays_orders],
    ['Total customers', stats.total_customers],
    ["Today's revenue", `$${Number(stats.todays_revenue).toFixed(2)}`],
    ['Total revenue', `$${Number(stats.total_revenue).toFixed(2)}`]
  ];
  const container = document.getElementById('dashboard-stats');
  container.replaceChildren();
  for (const [label, value] of tiles) {
    const tile = document.createElement('div');
    tile.className = 'admin-stat';
    const title = document.createElement('span');
    title.textContent = label;
    const number = document.createElement('strong');
    number.textContent = value;
    tile.append(title, number);
    container.append(tile);
  }
  const popular = document.getElementById('popular-products');
  popular.replaceChildren();
  if (stats.popular_products.length === 0) popular.textContent = 'No completed orders yet.';
  for (const item of stats.popular_products) {
    const line = document.createElement('p');
    line.textContent = `${item.product_name}: ${item.quantity_sold} sold`;
    popular.append(line);
  }
}

async function loadOrders() {
  const query = new URLSearchParams();
  for (const [key, id] of [['search', 'order-search'], ['status', 'order-status-filter'], ['from', 'order-from'], ['to', 'order-to']]) {
    const value = document.getElementById(id).value;
    if (value) query.set(key, value);
  }
  const { orders } = await adminRequest(`/orders${query.size ? `?${query}` : ''}`);
  const tbody = document.getElementById('orders-table');
  tbody.replaceChildren();
  for (const order of orders) {
    const row = document.createElement('tr');
    addCell(row, order.order_number);
    addCell(row, `${order.full_name}\n${order.email}`);
    addCell(row, order.item_count);
    addCell(row, `$${Number(order.total).toFixed(2)}`);
    const statusCell = document.createElement('td');
    const select = document.createElement('select');
    select.className = 'admin-filter';
    for (const status of statuses) {
      const option = document.createElement('option');
      option.value = status;
      option.textContent = status;
      option.selected = status === order.order_status;
      select.append(option);
    }
    statusCell.append(select);
    row.append(statusCell);
    const actions = document.createElement('td');
    actions.append(
      makeButton('Details', () => showOrderDetails(order.id)),
      makeButton('Save status', async () => {
        try {
          await adminRequest(`/orders/${order.id}/status`, { method: 'PATCH', body: { status: select.value } });
          await Promise.all([loadOrders(), loadStats()]);
        } catch (error) {
          window.alert(error.message);
        }
      })
    );
    row.append(actions);
    tbody.append(row);
  }
  if (!orders.length) {
    const row = document.createElement('tr');
    addCell(row, 'No orders found.');
    tbody.append(row);
  }
}

async function showOrderDetails(id) {
  const { order } = await adminRequest(`/orders/${id}`);
  const panel = document.getElementById('order-details');
  panel.hidden = false;
  panel.replaceChildren();
  const heading = document.createElement('h3');
  heading.textContent = `Order ${order.order_number}`;
  const contact = document.createElement('p');
  contact.textContent = `${order.full_name} · ${order.email} · ${order.phone || 'No phone'} · ${order.address || 'No address'}`;
  const items = document.createElement('ul');
  for (const item of order.items) {
    const line = document.createElement('li');
    line.textContent = `${item.quantity} × ${item.product_name} — $${Number(item.line_total).toFixed(2)}`;
    items.append(line);
  }
  const instructions = document.createElement('p');
  instructions.textContent = order.special_instructions ? `Instructions: ${order.special_instructions}` : 'No special instructions.';
  panel.append(heading, contact, items, instructions);
}

async function loadCustomers() {
  const search = document.getElementById('customer-search').value.trim();
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  const { customers } = await adminRequest(`/customers${query}`);
  const tbody = document.getElementById('customers-table');
  tbody.replaceChildren();
  for (const customer of customers) {
    const row = document.createElement('tr');
    addCell(row, customer.full_name);
    addCell(row, customer.email);
    addCell(row, customer.phone);
    addCell(row, customer.address);
    addCell(row, customer.total_orders);
    const actions = document.createElement('td');
    actions.append(makeButton('Order history', () => showCustomerHistory(customer)));
    row.append(actions);
    tbody.append(row);
  }
  if (!customers.length) {
    const row = document.createElement('tr');
    addCell(row, 'No customers found.');
    tbody.append(row);
  }
}

async function showCustomerHistory(customer) {
  const { orders } = await adminRequest(`/customers/${customer.id}/orders`);
  const panel = document.getElementById('customer-history');
  panel.hidden = false;
  panel.replaceChildren();
  const heading = document.createElement('h3');
  heading.textContent = `Order history: ${customer.full_name}`;
  panel.append(heading);
  if (!orders.length) {
    const empty = document.createElement('p');
    empty.textContent = 'No previous orders.';
    panel.append(empty);
  }
  for (const order of orders) {
    const line = document.createElement('p');
    line.textContent = `${order.order_number} · ${order.created_at} · ${order.order_status} · $${Number(order.total).toFixed(2)}`;
    panel.append(line);
  }
}

async function loadProducts() {
  const { products } = await adminRequest('/products?includeUnavailable=true');
  const tbody = document.getElementById('products-table');
  tbody.replaceChildren();
  for (const product of products) {
    const row = document.createElement('tr');
    addCell(row, product.product_name);
    addCell(row, product.category);
    addCell(row, `$${Number(product.price).toFixed(2)}`);
    addCell(row, product.available ? 'Available' : 'Unavailable');
    const actions = document.createElement('td');
    actions.append(
      makeButton('Edit', () => editProduct(product)),
      makeButton(product.available ? 'Disable' : 'Enable', async () => {
        try {
          await adminRequest(`/products/${product.id}`, { method: 'PUT', body: { available: !product.available } });
          await loadProducts();
        } catch (error) {
          window.alert(error.message);
        }
      }),
      makeButton('Delete', async () => {
        if (!window.confirm(`Delete ${product.product_name}?`)) return;
        try {
          await adminRequest(`/products/${product.id}`, { method: 'DELETE' });
          await loadProducts();
        } catch (error) {
          window.alert(error.message);
        }
      }, true)
    );
    row.append(actions);
    tbody.append(row);
  }
}

function editProduct(product) {
  const form = document.getElementById('product-form');
  for (const field of ['id', 'slug', 'product_name', 'category', 'price', 'image_url', 'description']) {
    form.elements[field].value = product[field] ?? '';
  }
  form.elements.available.value = String(Boolean(product.available));
  document.getElementById('save-product-button').textContent = 'Save changes';
  document.getElementById('cancel-product-edit').hidden = false;
  form.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function resetProductForm() {
  document.getElementById('product-form').reset();
  document.getElementById('product-form').elements.id.value = '';
  document.getElementById('save-product-button').textContent = 'Add product';
  document.getElementById('cancel-product-edit').hidden = true;
}

async function loadBackups() {
  const { backups } = await adminRequest('/backups');
  const list = document.getElementById('backup-list');
  list.replaceChildren();
  for (const backup of backups) {
    const item = document.createElement('li');
    item.textContent = `${backup.filename} · ${new Date(backup.created_at).toLocaleString()} · ${Math.ceil(backup.size_bytes / 1024)} KB`;
    list.append(item);
  }
  if (!backups.length) list.textContent = 'No backups created yet.';
}

document.getElementById('login-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = document.getElementById('login-button');
  button.disabled = true;
  setMessage('login-message', 'Signing in…');
  const values = new FormData(event.currentTarget);
  try {
    const result = await CafeAPI.request('/auth/login', {
      method: 'POST',
      body: { username: values.get('username'), password: values.get('password') }
    });
    adminToken = result.token;
    sessionStorage.setItem(adminTokenKey, adminToken);
    await showDashboard();
  } catch (error) {
    setMessage('login-message', error.message, true);
  } finally {
    button.disabled = false;
  }
});

document.getElementById('logout-button').addEventListener('click', logout);
document.getElementById('search-orders').addEventListener('click', () => loadOrders().catch(error => window.alert(error.message)));
document.getElementById('search-customers').addEventListener('click', () => loadCustomers().catch(error => window.alert(error.message)));
document.getElementById('cancel-product-edit').addEventListener('click', resetProductForm);

document.getElementById('product-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const id = values.get('id');
  const body = {
    slug: values.get('slug'),
    product_name: values.get('product_name'),
    category: values.get('category'),
    price: Number(values.get('price')),
    image_url: values.get('image_url'),
    description: values.get('description'),
    available: values.get('available') === 'true'
  };
  try {
    await adminRequest(id ? `/products/${id}` : '/products', { method: id ? 'PUT' : 'POST', body });
    setMessage('product-message', 'Product saved.');
    resetProductForm();
    await loadProducts();
  } catch (error) {
    setMessage('product-message', error.message, true);
  }
});

document.getElementById('create-backup').addEventListener('click', async () => {
  const button = document.getElementById('create-backup');
  button.disabled = true;
  setMessage('backup-message', 'Creating database backup…');
  try {
    const { backup } = await adminRequest('/backups', { method: 'POST' });
    setMessage('backup-message', `Backup created: ${backup.filename}`);
    await loadBackups();
  } catch (error) {
    setMessage('backup-message', error.message, true);
  } finally {
    button.disabled = false;
  }
});

if (adminToken) {
  adminRequest('/auth/me').then(showDashboard).catch(logout);
}
