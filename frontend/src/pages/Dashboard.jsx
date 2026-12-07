import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { fetchDashboardStats, checkHealth } from '../api.js'

export default function Dashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [health, setHealth] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadData() {
      try {
        const [dashData, healthData] = await Promise.all([
          fetchDashboardStats().catch(() => null),
          checkHealth().catch(() => null),
        ])
        setStats(dashData)
        setHealth(healthData)
      } catch (err) {
        console.error('Failed to load dashboard data:', err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const totalPatients = stats?.total_patients ?? 0
  const highRiskCount = stats?.high_risk_count ?? 0
  const mciCount = stats?.mci_count ?? 0
  const pendingReviews = stats?.pending_reviews ?? 0
  const recentPatients = stats?.recent_patients ?? []

  const isSystemReady = health?.status === 'ready'

  return (
    <div className="container">
      {/* Doctor Welcome Header */}
      <div className="doctor-header">
        <div className="doctor-welcome">
          <h1>Welcome, {user?.full_name || `Dr. ${user?.username || 'Doctor'}`} 👋</h1>
          <p>
            {user?.doctor_id ? <strong style={{ color: '#2563eb' }}>Doctor ID: {user.doctor_id}</strong> : ''}
            {user?.doctor_id ? ' • ' : ''}
            {user?.department || 'Department of Neurology'} • Active Clinical Decision Support Session
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/patients/new" className="btn">+ Add New Patient</Link>
          <Link to="/patients" className="btn btn-secondary">Patient Directory</Link>
        </div>
      </div>

      {/* Stats Metric Cards */}
      <div className="stats-row">
        <div className="stat-card">
          <span className="stat-label">Total Registered Patients</span>
          <span className="stat-value">{loading ? '...' : totalPatients}</span>
          <span className="stat-desc">Active in database</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">High Risk Cases</span>
          <span className="stat-value" style={{ color: '#dc2626' }}>{loading ? '...' : highRiskCount}</span>
          <span className="stat-desc" style={{ color: '#dc2626' }}>Mild / Moderate / Severe</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">MCI Patients</span>
          <span className="stat-value" style={{ color: '#ca8a04' }}>{loading ? '...' : mciCount}</span>
          <span className="stat-desc" style={{ color: '#ca8a04' }}>Very Mild / Impairment</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">System AI Status</span>
          <span className="stat-value" style={{ color: isSystemReady ? '#16a34a' : '#f59e0b', fontSize: '18px', marginTop: '12px' }}>
            ● {isSystemReady ? 'Models Ready' : (health?.status || 'Connecting')}
          </span>
          <span className="stat-desc">
            {health?.database === 'connected' ? 'DB Active • PyTorch & SHAP' : 'Check backend service'}
          </span>
        </div>
      </div>

      {/* Quick Action Navigation Tiles */}
      <div className="dashboard-actions">
        <Link to="/patients" className="action-tile">
          <div className="action-icon">👥</div>
          <div className="action-info">
            <h4>Patient Directory</h4>
            <p>View, manage, and register new patients</p>
          </div>
        </Link>
        <Link to="/mri" className="action-tile">
          <div className="action-icon">🧠</div>
          <div className="action-info">
            <h4>MRI Brain Scan Staging</h4>
            <p>Upload scans & run PyTorch Deep Learning Staging</p>
          </div>
        </Link>
        <Link to="/patients" className="action-tile">
          <div className="action-icon">🩺</div>
          <div className="action-info">
            <h4>Pending Reviews ({loading ? '...' : pendingReviews})</h4>
            <p>Assessments awaiting clinician sign-off</p>
          </div>
        </Link>
      </div>

      {/* Recent Patients Table */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0, color: '#0f172a' }}>Recent Patient Clinical Activity</h3>
          <Link to="/patients" style={{ fontSize: 13, fontWeight: 600 }}>View All Patients →</Link>
        </div>

        {loading ? (
          <p style={{ color: '#64748b' }}>Loading verified patient records from database...</p>
        ) : recentPatients.length === 0 ? (
          <p style={{ color: '#64748b' }}>No patients registered yet. Click "+ Add New Patient" above to get started.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Patient ID</th>
                <th>Full Name</th>
                <th>Age / Gender</th>
                <th>Latest MMSE</th>
                <th>Clinical Staging</th>
                <th>Doctor Review</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {recentPatients.slice(0, 8).map((p) => {
                const stageLower = (p.latest_stage || '').toLowerCase()
                const badgeClass = stageLower.includes('very mild') || stageLower === 'mci'
                  ? 'mci'
                  : stageLower.includes('mild')
                  ? 'mild'
                  : stageLower.includes('moderate') || stageLower.includes('severe')
                  ? 'moderate'
                  : stageLower.includes('normal') || stageLower.includes('non')
                  ? 'normal'
                  : 'neutral'

                return (
                  <tr key={p.id}>
                    <td><strong>#{p.id}</strong></td>
                    <td style={{ fontWeight: 600 }}>{p.full_name}</td>
                    <td>{p.age} yrs • {p.gender}</td>
                    <td>{p.latest_mmse !== null ? `${p.latest_mmse}/30` : 'Pending'}</td>
                    <td>
                      <span className={`stage-badge stage-${badgeClass}`}>
                        {p.latest_stage || 'Unassessed'}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontSize: 12, color: p.review_status === 'reviewed' || p.review_status === 'confirmed' ? '#16a34a' : '#f59e0b', fontWeight: 600 }}>
                        {p.review_status === 'reviewed' ? '✓ Reviewed' : p.review_status === 'confirmed' ? '✓ Confirmed' : p.latest_assessment_id ? '⏳ Pending Review' : '—'}
                      </span>
                    </td>
                    <td>
                      {p.latest_assessment_id ? (
                        <Link to={`/assessments/${p.latest_assessment_id}`} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }}>
                          View Report
                        </Link>
                      ) : (
                        <Link to={`/patients/${p.id}/assess`} className="btn" style={{ padding: '4px 10px', fontSize: 12 }}>
                          Assess
                        </Link>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
