import { api, newIdempotencyKey } from './client'

// Staff and admin operations for the website. Every call is checked by the server against the signed-in
// account's permissions and branch assignment. The browser never decides access on its own.

const b = (branchId) => `/api/v1/branches/${branchId}`

export const branchApi = {
  list: () => api.get('/api/v1/branches'),
  accessible: () => api.get('/api/v1/branches/accessible'),
}

export const floorApi = {
  tables: (branchId) => api.get(`${b(branchId)}/tables`),
  setTableStatus: (branchId, tableId, status) => api.patch(`${b(branchId)}/tables/${tableId}/status`, { status }),
  assignWaiter: (branchId, tableId, waiterUserId) => api.post(`${b(branchId)}/tables/${tableId}/assignment`, { waiterUserId }),
  staff: (branchId) => api.get(`${b(branchId)}/staff`),
  waiters: (branchId) => api.get(`${b(branchId)}/tables/waiters`),
  createTable: (branchId, input) => api.post(`${b(branchId)}/tables`, input),
  updateTable: (branchId, tableId, input) => api.patch(`${b(branchId)}/tables/${tableId}`, input),
  deleteTable: (branchId, tableId) => api.del(`${b(branchId)}/tables/${tableId}`),
}

export const ordersApi = {
  list: (branchId, status) => api.get(`${b(branchId)}/orders${status ? `?status=${status}` : ''}`),
  order: (id) => api.get(`/api/v1/orders/${id}`),
  create: (branchId, input, idempotencyKey) =>
    api.post(`${b(branchId)}/orders`, input, { 'Idempotency-Key': idempotencyKey || newIdempotencyKey() }),
  setStatus: (orderId, status) => api.patch(`/api/v1/orders/${orderId}/status`, { status }),
  bills: (branchId, status) => api.get(`${b(branchId)}/bills${status ? `?status=${status}` : ''}`),
  createBill: (branchId, orderId) => api.post(`${b(branchId)}/orders/${orderId}/bill`),
  bill: (branchId, billId) => api.get(`${b(branchId)}/bills/${billId}`),
  receipt: (branchId, billId) => api.get(`${b(branchId)}/bills/${billId}/receipt`),
  pay: (branchId, billId, method, amount) =>
    api.post(`${b(branchId)}/bills/${billId}/payments`, { method, amount }, { 'Idempotency-Key': newIdempotencyKey() }),
  requestRefund: (branchId, paymentId, amount, reason) =>
    api.post(`${b(branchId)}/payments/${paymentId}/refunds`, { amount, reason }),
}

export const receptionApi = {
  day: (branchId, date) => api.get(`${b(branchId)}/reservations?date=${date}`),
  confirm: (branchId, id) => api.post(`${b(branchId)}/reservations/${id}/confirm`),
  checkIn: (branchId, id) => api.post(`${b(branchId)}/reservations/${id}/check-in`),
  walkIn: (branchId, input) => api.post(`${b(branchId)}/walk-ins`, input),
  cancel: (id) => api.post(`/api/v1/reservations/${id}/cancel`),
}

export const managerApi = {
  inventory: (branchId) => api.get(`${b(branchId)}/inventory`),
  addItem: (branchId, input) => api.post(`${b(branchId)}/inventory`, input),
  adjustStock: (branchId, itemId, delta, reason) => api.post(`${b(branchId)}/inventory/${itemId}/movements`, { delta, reason }),
  expenses: (branchId) => api.get(`${b(branchId)}/expenses`),
  expenseHistory: (branchId) => api.get(`${b(branchId)}/expenses/history`),
  recordExpense: (branchId, input) => api.post(`${b(branchId)}/expenses`, input),
  decideExpense: (branchId, id, approve) => api.post(`${b(branchId)}/expenses/${id}/decision`, { approve }),
  refundsRequested: (branchId) => api.get(`${b(branchId)}/refunds?status=REQUESTED`),
  decideRefund: (branchId, id, approve) => api.post(`${b(branchId)}/refunds/${id}/decision`, { approve }),
  createStaff: (branchId, input) => api.post(`${b(branchId)}/staff`, input),
  disableStaff: (branchId, userId) => api.del(`${b(branchId)}/staff/${userId}`),
  sales: (branchId, from, to) => api.get(`${b(branchId)}/reports/sales?from=${from}&to=${to}`),
  updateItem: (branchId, itemId, input) => api.patch(`${b(branchId)}/inventory/${itemId}`, input),
  archiveItem: (branchId, itemId) => api.del(`${b(branchId)}/inventory/${itemId}`),
  updateExpense: (branchId, id, input) => api.patch(`${b(branchId)}/expenses/${id}`, input),
  deleteExpense: (branchId, id) => api.del(`${b(branchId)}/expenses/${id}`),
  updateStaff: (branchId, userId, input) => api.put(`${b(branchId)}/staff/${userId}`, input),
  changeStaffRole: (branchId, userId, role) => api.patch(`${b(branchId)}/staff/${userId}`, { role }),
}

export const menuApi = {
  list: () => api.get('/api/v1/menu'),
  addItem: (input) => api.post('/api/v1/menu/items', input),
  addCategory: (input) => api.post('/api/v1/menu/categories', input),
  updateDetails: (itemId, input) => api.patch(`/api/v1/menu/items/${itemId}`, input),
  updatePrice: (itemId, price) => api.patch(`/api/v1/menu/items/${itemId}/price`, { price }),
  setAvailability: (itemId, available) => api.patch(`/api/v1/menu/items/${itemId}/availability`, { available }),
}

export const adminApi = {
  managers: () => api.get('/api/v1/admin/managers'),
  createManager: (input) => api.post('/api/v1/admin/managers', input),
  updateManagerAssignments: (userId, branchIds) =>
    api.put(`/api/v1/admin/managers/${userId}/assignments`, { branchIds }),
  roles: () => api.get('/api/v1/roles'),
  permissions: () => api.get('/api/v1/permissions'),
  updateRolePermissions: (code, permissions) => api.put(`/api/v1/roles/${code}/permissions`, { permissions }),
}

export const feedbackApi = {
  reviewHistory: () => api.get('/api/v1/feedback/reviews/history'),
  enquiryHistory: () => api.get('/api/v1/feedback/enquiries/history'),
  reviews: (status) => api.get(`/api/v1/feedback/reviews?status=${status}`),
  decideReview: (id, approve) => api.post(`/api/v1/feedback/reviews/${id}/decision`, { approve }),
  enquiries: () => api.get('/api/v1/feedback/enquiries'),
  publishedReviews: () => api.get('/api/v1/reviews'),
}
