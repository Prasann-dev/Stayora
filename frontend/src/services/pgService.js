export function resolveApiBase(rawUrl = import.meta.env?.VITE_API_URL) {
  const cleaned = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!cleaned) return '/api';
  return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
}

export function resolveImageUrl(url, rawApiUrl = import.meta.env?.VITE_API_URL) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed.startsWith('/uploads/')) return trimmed;
  const backendOrigin = (rawApiUrl || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');
  return backendOrigin ? `${backendOrigin}${trimmed}` : trimmed;
}

const API_BASE = resolveApiBase();

async function parseApiJson(res) {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return json;
}

function authHeaders(token, hasBody = false) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (hasBody) headers['Content-Type'] = 'application/json';
  return headers;
}

// Unified Auth APIs
export async function registerUser(payload) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: authHeaders('', true),
    body: JSON.stringify(payload),
  });
  return parseApiJson(res);
}

export async function loginUser(payload) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: authHeaders('', true),
    body: JSON.stringify(payload),
  });
  return parseApiJson(res);
}

export async function fetchCurrentUser(token, signal) {
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: authHeaders(token),
    signal,
  });
  return parseApiJson(res);
}

// Public & Student-accessible PG APIs
export async function fetchPgListings(filters = {}, signal) {
  const params = new URLSearchParams();
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  if (filters.city && filters.city !== 'All Cities') params.set('city', filters.city);
  if (filters.area && filters.area !== 'All Bengaluru' && filters.area !== 'All Areas') {
    params.set('area', filters.area);
  }
  if (filters.sourceType && filters.sourceType !== 'all') params.set('sourceType', filters.sourceType);
  if (filters.genderType && filters.genderType !== 'all') params.set('genderType', filters.genderType);
  if (filters.sharingType) params.set('sharingType', filters.sharingType);
  if (filters.maxRent) params.set('maxRent', String(filters.maxRent));
  if (typeof filters.nearLat === 'number' && typeof filters.nearLng === 'number') {
    params.set('lat', String(filters.nearLat));
    params.set('lng', String(filters.nearLng));
  }
  if (filters.sort) params.set('sort', filters.sort);

  const res = await fetch(`${API_BASE}/pgs?${params.toString()}`, { signal });
  const json = await parseApiJson(res);
  return {
    items: json.data || [],
    categoryCounts: json.categoryCounts || { Boys: 0, Girls: 0, 'Co-living': 0 },
    cityCounts: json.cityCounts || {},
    areaCounts: json.areaCounts || {},
  };
}

export async function fetchPgById(id, signal) {
  const res = await fetch(`${API_BASE}/pgs/${encodeURIComponent(id)}`, { signal });
  const json = await parseApiJson(res);
  return json.data;
}

export async function fetchPgReviews(pgId, sort = 'newest', signal) {
  const params = new URLSearchParams({ sort });
  const res = await fetch(`${API_BASE}/pgs/${encodeURIComponent(pgId)}/reviews?${params.toString()}`, {
    signal,
  });
  return parseApiJson(res);
}

export async function submitOwnerPgListing(payload, token = '') {
  const res = await fetch(`${API_BASE}/pgs`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function submitPgReview(pgId, payload, token = '') {
  const res = await fetch(`${API_BASE}/pgs/${encodeURIComponent(pgId)}/reviews`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function fetchShortlist(token = '', signal) {
  const res = await fetch(`${API_BASE}/shortlist`, {
    headers: authHeaders(token),
    signal,
  });
  const json = await parseApiJson(res);
  return json.data || [];
}

export async function saveToShortlist(pgId, token = '') {
  const res = await fetch(`${API_BASE}/shortlist`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ pgId }),
  });
  return parseApiJson(res);
}

export async function removeFromShortlist(pgId, token = '') {
  const res = await fetch(`${API_BASE}/shortlist/${encodeURIComponent(pgId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseApiJson(res);
}

export async function submitVisitInquiry(payload, token = '') {
  const res = await fetch(`${API_BASE}/inquiries`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return { inquiry: json.data };
}

// Student RBAC APIs
export async function fetchStudentDashboard(token, signal) {
  const res = await fetch(`${API_BASE}/student/dashboard`, {
    headers: authHeaders(token),
    signal,
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function createStudentBooking(token, payload) {
  const res = await fetch(`${API_BASE}/student/bookings`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function cancelStudentBooking(token, bookingId) {
  const res = await fetch(`${API_BASE}/student/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'PATCH',
    headers: authHeaders(token),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function createStudentComplaint(token, payload) {
  const res = await fetch(`${API_BASE}/student/complaints`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

// Owner RBAC APIs
export async function fetchOwnerOverview(token, signal) {
  const res = await fetch(`${API_BASE}/owner/overview`, {
    headers: authHeaders(token),
    signal,
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function ownerCreatePg(token, payload) {
  const res = await fetch(`${API_BASE}/owner/pgs`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function ownerUpdatePg(token, pgId, payload) {
  const res = await fetch(`${API_BASE}/owner/pgs/${encodeURIComponent(pgId)}`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function ownerDeletePg(token, pgId) {
  const res = await fetch(`${API_BASE}/owner/pgs/${encodeURIComponent(pgId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseApiJson(res);
}

export async function ownerRespondBooking(token, bookingId, status, ownerNote = '') {
  const res = await fetch(`${API_BASE}/owner/bookings/${encodeURIComponent(bookingId)}`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify({ status, ownerNote }),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function ownerRespondInquiry(token, inquiryId, payload) {
  const res = await fetch(`${API_BASE}/owner/inquiries/${encodeURIComponent(inquiryId)}`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

// Admin RBAC APIs
export async function adminLogin(email, password) {
  const res = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: authHeaders('', true),
    body: JSON.stringify({ email, password }),
  });
  return parseApiJson(res);
}

export async function fetchAdminOverview(token, signal) {
  const res = await fetch(`${API_BASE}/admin/overview`, {
    headers: authHeaders(token),
    signal,
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function adminCreatePg(token, payload) {
  const res = await fetch(`${API_BASE}/admin/pgs`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function adminUpdatePg(token, pgId, payload) {
  const res = await fetch(`${API_BASE}/admin/pgs/${encodeURIComponent(pgId)}`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function adminDeletePg(token, pgId) {
  const res = await fetch(`${API_BASE}/admin/pgs/${encodeURIComponent(pgId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseApiJson(res);
}

export async function adminUpdateUser(token, userId, status) {
  const res = await fetch(`${API_BASE}/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify({ status }),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function adminDeleteUser(token, userId) {
  const res = await fetch(`${API_BASE}/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseApiJson(res);
}

export async function adminUpdateComplaint(token, complaintId, payload) {
  const res = await fetch(`${API_BASE}/admin/complaints/${encodeURIComponent(complaintId)}`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function adminDeleteReview(token, reviewId) {
  const res = await fetch(`${API_BASE}/admin/reviews/${encodeURIComponent(reviewId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseApiJson(res);
}

export async function adminUpdateInquiry(token, inquiryId, status) {
  const res = await fetch(`${API_BASE}/admin/inquiries/${encodeURIComponent(inquiryId)}`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify({ status }),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function adminDeleteInquiry(token, inquiryId) {
  const res = await fetch(`${API_BASE}/admin/inquiries/${encodeURIComponent(inquiryId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseApiJson(res);
}
