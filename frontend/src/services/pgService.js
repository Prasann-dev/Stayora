const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function parseApiJson(res) {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return json;
}

function adminHeaders(token, hasBody = false) {
  const headers = { Authorization: `Bearer ${token}` };
  if (hasBody) headers['Content-Type'] = 'application/json';
  return headers;
}

export async function fetchPgListings(filters = {}, signal) {
  const params = new URLSearchParams();
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  if (filters.area && filters.area !== 'All Bengaluru') params.set('area', filters.area);
  if (filters.sourceType && filters.sourceType !== 'all') params.set('sourceType', filters.sourceType);
  if (filters.genderType && filters.genderType !== 'all') params.set('genderType', filters.genderType);
  if (filters.maxRent) params.set('maxRent', String(filters.maxRent));
  if (filters.sort) params.set('sort', filters.sort);

  const res = await fetch(`${API_BASE}/pgs?${params.toString()}`, { signal });
  const json = await parseApiJson(res);
  return {
    items: json.data || [],
    categoryCounts: json.categoryCounts || { Boys: 0, Girls: 0, 'Co-living': 0 },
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

export async function submitOwnerPgListing(payload) {
  const res = await fetch(`${API_BASE}/pgs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function submitPgReview(pgId, payload) {
  const res = await fetch(`${API_BASE}/pgs/${encodeURIComponent(pgId)}/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function fetchShortlist(signal) {
  const res = await fetch(`${API_BASE}/shortlist`, { signal });
  const json = await parseApiJson(res);
  return json.data || [];
}

export async function saveToShortlist(pgId) {
  const res = await fetch(`${API_BASE}/shortlist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pgId }),
  });
  return parseApiJson(res);
}

export async function removeFromShortlist(pgId) {
  const res = await fetch(`${API_BASE}/shortlist/${encodeURIComponent(pgId)}`, {
    method: 'DELETE',
  });
  return parseApiJson(res);
}

export async function submitVisitInquiry(payload) {
  const res = await fetch(`${API_BASE}/inquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return { inquiry: json.data };
}

// Admin APIs
export async function adminLogin(email, password) {
  const res = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return parseApiJson(res);
}

export async function fetchAdminOverview(token, signal) {
  const res = await fetch(`${API_BASE}/admin/overview`, {
    headers: adminHeaders(token),
    signal,
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function adminCreatePg(token, payload) {
  const res = await fetch(`${API_BASE}/admin/pgs`, {
    method: 'POST',
    headers: adminHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function adminUpdatePg(token, pgId, payload) {
  const res = await fetch(`${API_BASE}/admin/pgs/${encodeURIComponent(pgId)}`, {
    method: 'PATCH',
    headers: adminHeaders(token, true),
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function adminDeletePg(token, pgId) {
  const res = await fetch(`${API_BASE}/admin/pgs/${encodeURIComponent(pgId)}`, {
    method: 'DELETE',
    headers: adminHeaders(token),
  });
  return parseApiJson(res);
}

export async function adminDeleteReview(token, reviewId) {
  const res = await fetch(`${API_BASE}/admin/reviews/${encodeURIComponent(reviewId)}`, {
    method: 'DELETE',
    headers: adminHeaders(token),
  });
  return parseApiJson(res);
}

export async function adminUpdateInquiry(token, inquiryId, status) {
  const res = await fetch(`${API_BASE}/admin/inquiries/${encodeURIComponent(inquiryId)}`, {
    method: 'PATCH',
    headers: adminHeaders(token, true),
    body: JSON.stringify({ status }),
  });
  const json = await parseApiJson(res);
  return json.data;
}

export async function adminDeleteInquiry(token, inquiryId) {
  const res = await fetch(`${API_BASE}/admin/inquiries/${encodeURIComponent(inquiryId)}`, {
    method: 'DELETE',
    headers: adminHeaders(token),
  });
  return parseApiJson(res);
}
