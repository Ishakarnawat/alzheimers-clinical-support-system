const BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

function authHeaders() {
  const token = localStorage.getItem('token')
  if (!token || token === 'undefined' || token === 'null') {
    return {}
  }
  return { Authorization: `Bearer ${token}` }
}

function handleAuthResponse(res, errData) {
  if (res.status === 401) {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    const msg = errData?.detail || 'Session expired. Please sign in with your Doctor credentials.'
    window.dispatchEvent(new CustomEvent('auth-expired', { detail: msg }))
    throw new Error(msg)
  }
}

export async function login(username, password) {
  const body = new URLSearchParams()
  body.append('username', username.trim())
  body.append('password', password)
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Invalid credentials. Please verify your Doctor ID/Username and password.')
  }
  return res.json()
}

export async function registerDoctor(payload) {
  const res = await fetch(`${BASE}/api/auth/register-doctor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Doctor registration failed')
  }
  return res.json()
}

export async function fetchDoctors() {
  const res = await fetch(`${BASE}/api/auth/doctors`)
  if (!res.ok) return []
  return res.json()
}

export async function getCurrentUser() {
  return apiGet('/api/auth/me')
}

export async function apiGet(path) {
  const res = await fetch(`${BASE}${path}`, { headers: { ...authHeaders() } })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    handleAuthResponse(res, err)
    throw new Error(err.detail || `GET ${path} failed`)
  }
  return res.json()
}

export async function apiPost(path, data) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    handleAuthResponse(res, err)
    throw new Error(err.detail || `POST ${path} failed`)
  }
  return res.json()
}

export async function apiPatch(path, data) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    handleAuthResponse(res, err)
    throw new Error(err.detail || `PATCH ${path} failed`)
  }
  return res.json()
}

export async function fetchDashboardStats() {
  return apiGet('/api/dashboard/stats')
}

export async function checkHealth() {
  const res = await fetch(`${BASE}/health`)
  return res.json()
}

export async function reviewAssessment(assessmentId, doctorNotes, reviewStatus = 'reviewed') {
  return apiPatch(`/api/assessments/${assessmentId}/review`, {
    doctor_notes: doctorNotes,
    review_status: reviewStatus,
  })
}

export async function fetchPatients() {
  return apiGet('/api/patients')
}

export async function fetchSampleMRIs() {
  return apiGet('/api/mri/samples')
}

export async function fetchPatientMRIs(patientId) {
  return apiGet(`/api/mri/patient/${patientId}`)
}

export async function uploadMRI(patientId, file) {
  const formData = new FormData()
  formData.append('patient_id', patientId)
  formData.append('file', file)

  const res = await fetch(`${BASE}/api/mri/upload`, {
    method: 'POST',
    headers: { ...authHeaders() },
    body: formData,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    handleAuthResponse(res, err)
    throw new Error(err.detail || 'MRI upload failed')
  }
  return res.json()
}

export async function analyzeSampleMRI(patientId, sampleKey) {
  const formData = new FormData()
  formData.append('patient_id', patientId)
  formData.append('sample_key', sampleKey)

  const res = await fetch(`${BASE}/api/mri/analyze-sample`, {
    method: 'POST',
    headers: { ...authHeaders() },
    body: formData,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    handleAuthResponse(res, err)
    throw new Error(err.detail || 'Sample MRI analysis failed')
  }
  return res.json()
}

export function reportUrl(assessmentId) {
  const token = localStorage.getItem('token')
  return token
    ? `${BASE}/api/assessments/${assessmentId}/report?token=${encodeURIComponent(token)}`
    : `${BASE}/api/assessments/${assessmentId}/report`
}

export { BASE }
