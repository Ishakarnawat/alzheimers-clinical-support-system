import { Routes, Route, Navigate, Link } from 'react-router-dom'
import { useAuth } from './auth.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Patients from './pages/Patients.jsx'
import PatientRegister from './pages/PatientRegister.jsx'
import MRIAnalyzer from './pages/MRIAnalyzer.jsx'
import Assessment from './pages/Assessment.jsx'
import Result from './pages/Result.jsx'
import Records from './pages/Records.jsx'

function Protected({ children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return children
}

function Navbar() {
  const { user, signOut } = useAuth()
  if (!user) return null
  const displayName = user.full_name || user.username
  return (
    <div className="navbar">
      <div className="nav-links">
        <Link to="/" className="brand-logo">🧠 Alzheimer's CDSS</Link>
        <Link to="/">Dashboard</Link>
        <Link to="/patients">Patients</Link>
        <Link to="/mri" className="mri-nav-highlight">🧠 MRI Analyzer</Link>
      </div>
      <div className="nav-user" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: '#0f172a' }}>
            👨‍⚕️ {displayName}
          </div>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {user.doctor_id ? <span style={{ color: '#2563eb', fontWeight: 600 }}>ID: {user.doctor_id}</span> : user.role.toUpperCase()}
            {user.department ? ` • ${user.department}` : ''}
          </div>
        </div>
        <button className="btn btn-secondary" onClick={signOut} style={{ fontSize: 12, padding: '6px 12px' }}>
          Logout
        </button>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <>
      <Navbar />
      <div className="clinical-disclaimer-banner">
        <span className="disclaimer-badge">RESEARCH PROTOTYPE</span>
        <span>
          Clinical Decision Support System — For investigational use only.
          Algorithmic outputs do not constitute a definitive medical diagnosis and must be interpreted by a qualified clinician.
        </span>
      </div>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Protected><Dashboard /></Protected>} />
        <Route path="/patients" element={<Protected><Patients /></Protected>} />
        <Route path="/patients/new" element={<Protected><PatientRegister /></Protected>} />
        <Route path="/mri" element={<Protected><MRIAnalyzer /></Protected>} />
        <Route path="/patients/:id/assess" element={<Protected><Assessment /></Protected>} />
        <Route path="/patients/:id/records" element={<Protected><Records /></Protected>} />
        <Route path="/assessments/:id" element={<Protected><Result /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
