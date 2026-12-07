import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiGet } from '../api'

export default function Patients() {
  const [patients, setPatients] = useState([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    apiGet('/api/patients').then(setPatients).catch((e) => setError(e.message))
  }, [])

  const filtered = patients.filter(p => 
    p.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    String(p.id).includes(search)
  )

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1>Patient Directory</h1>
          <p className="subtitle">Manage authorized clinic patient profiles & historical assessments</p>
        </div>
        <Link className="btn btn-primary" to="/patients/new">+ Register New Patient</Link>
      </div>

      {error && <div className="error-alert">{error}</div>}

      <div className="card shadow-glow">
        <div style={{ marginBottom: 16 }}>
          <input 
            type="text"
            placeholder="🔍 Search patients by name or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', maxWidth: 400 }}
          />
        </div>

        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Full Name</th>
              <th>Age</th>
              <th>Gender</th>
              <th>Education</th>
              <th>Clinical Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id}>
                <td><strong>#{p.id}</strong></td>
                <td style={{ fontWeight: 600 }}>{p.full_name}</td>
                <td>{p.age} yrs</td>
                <td>{p.gender}</td>
                <td>{p.education_years} yrs</td>
                <td>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Link to={`/patients/${p.id}/assess`} className="btn" style={{ padding: '4px 10px', fontSize: 12 }}>
                      + Assess
                    </Link>
                    <Link to={`/patients/${p.id}/records`} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }}>
                      History & Charts
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan="6" style={{ textAlign: 'center', color: '#64748b' }}>No matching patients found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
