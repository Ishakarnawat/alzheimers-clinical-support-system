import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { apiGet } from '../api'

export default function Records() {
  const { id } = useParams()
  const [patient, setPatient] = useState(null)
  const [items, setItems] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    apiGet(`/api/patients/${id}`)
      .then(setPatient)
      .catch(() => {})

    apiGet(`/api/patients/${id}/assessments`)
      .then(setItems)
      .catch((e) => setError(e.message))
  }, [id])

  const progress = items.map((a, i) => ({
    visit: `Visit #${i + 1}`,
    MMSE: a.mmse_score,
    MoCA: a.moca_score,
    ADL: a.adl_score,
  }))

  return (
    <div className="container">
      {patient && (
        <div className="card" style={{ backgroundColor: '#f8fafc', borderColor: '#cbd5e1', padding: '16px 20px', marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Patient Longitudinal Record</span>
              <h2 style={{ margin: '4px 0 2px', color: '#0f172a' }}>{patient.full_name} (#{patient.id})</h2>
              <span style={{ fontSize: 13, color: '#475569' }}>
                Age: <strong>{patient.age} yrs</strong> • Gender: <strong>{patient.gender}</strong> • Total Assessments: <strong>{items.length}</strong>
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Link to={`/patients/${patient.id}/assess`} className="btn btn-primary" style={{ fontSize: 12, padding: '6px 12px' }}>
                + New Assessment
              </Link>
              <Link to="/patients" className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 12px' }}>
                Back to Directory
              </Link>
            </div>
          </div>
        </div>
      )}

      {error && <div className="error-alert">{error}</div>}

      <div className="card shadow-glow">
        <h3>Longitudinal Cognitive Progress Tracking</h3>
        <p className="subtitle">Progression of MMSE, MoCA, and functional ADL scores across sequential clinical visits</p>
        <div style={{ marginTop: 16 }}>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={progress}>
              <XAxis dataKey="visit" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }} />
              <Legend />
              <Line type="monotone" dataKey="MMSE" stroke="#2563eb" strokeWidth={2} />
              <Line type="monotone" dataKey="MoCA" stroke="#16a34a" strokeWidth={2} />
              <Line type="monotone" dataKey="ADL" stroke="#dc2626" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card shadow-glow">
        <h3>Historical Clinical Assessments</h3>
        <table>
          <thead>
            <tr>
              <th>Visit</th>
              <th>Assessment ID</th>
              <th>MMSE</th>
              <th>MoCA</th>
              <th>ADL</th>
              <th>Algorithmic Staging</th>
              <th>Doctor Review</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a, i) => (
              <tr key={a.id}>
                <td><strong>Visit #{i + 1}</strong></td>
                <td>#{a.id}</td>
                <td>{a.mmse_score}/30</td>
                <td>{a.moca_score}/30</td>
                <td>{a.adl_score}/100</td>
                <td>
                  <span className={`stage-badge stage-${(a.predicted_stage || '').toLowerCase().includes('very mild') ? 'mci' : (a.predicted_stage || '').toLowerCase().includes('mild') ? 'mild' : (a.predicted_stage || '').toLowerCase().includes('moderate') ? 'moderate' : 'normal'}`}>
                    {a.predicted_stage}
                  </span>
                </td>
                <td>
                  <span style={{ fontSize: 12, fontWeight: 600, color: a.review_status === 'reviewed' || a.review_status === 'confirmed' ? '#16a34a' : '#f59e0b' }}>
                    {a.review_status === 'confirmed' ? '✓ Confirmed' : a.review_status === 'reviewed' ? '✓ Reviewed' : '⏳ Pending'}
                  </span>
                </td>
                <td>
                  <Link to={`/assessments/${a.id}`} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }}>
                    View Full Report
                  </Link>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan="8" style={{ textAlign: 'center', color: '#64748b' }}>No clinical assessments recorded for this patient yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
