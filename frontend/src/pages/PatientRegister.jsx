import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiPost } from '../api'

export default function PatientRegister() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    full_name: '',
    age: '',
    gender: 'female',
    education_years: '',
    medical_history: '',
    family_history: '',
    medications: '',
  })
  const [error, setError] = useState('')

  function update(k, v) { setForm({ ...form, [k]: v }) }

  function fillDemo() {
    setForm({
      full_name: 'Arthur Pendelton',
      age: '71',
      gender: 'male',
      education_years: '14',
      medical_history: 'Hypertension controlled with medication; occasional mild episodic forgetfulness.',
      family_history: 'Maternal grandfather had late-onset dementia at age 84.',
      medications: 'Amlodipine 5mg daily, Multivitamins',
    })
    setError('')
  }

  async function submit(e) {
    e.preventDefault()
    setError('')

    const ageNum = Number(form.age)
    if (!form.age || isNaN(ageNum) || ageNum < 18 || ageNum > 120) {
      return setError('Please enter a valid patient age between 18 and 120.')
    }

    const eduNum = Number(form.education_years)
    if (form.education_years === '' || isNaN(eduNum) || eduNum < 0 || eduNum > 30) {
      return setError('Please enter valid formal education years (0 - 30).')
    }

    try {
      const p = await apiPost('/api/patients', {
        ...form,
        age: ageNum,
        education_years: eduNum,
      })
      navigate(`/patients/${p.id}/assess`)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1>Patient Registration</h1>
          <p className="subtitle">Enter new patient clinical demographics (Record starts empty by default)</p>
        </div>
        <button type="button" onClick={fillDemo} className="btn btn-secondary" style={{ fontSize: 13 }}>
          ⚡ Load Sample Demo Profile
        </button>
      </div>

      <div className="card shadow-glow">
        <form onSubmit={submit}>
          <label>Full Legal Name *</label>
          <input 
            value={form.full_name} 
            onChange={(e) => update('full_name', e.target.value)} 
            placeholder="e.g. Jane Doe"
            required 
          />

          <div className="grid2">
            <div>
              <label>Age (years) *</label>
              <input 
                type="number" 
                value={form.age} 
                onChange={(e) => update('age', e.target.value)} 
                placeholder="e.g. 68"
                min="18"
                max="120"
                required 
              />
            </div>
            <div>
              <label>Gender *</label>
              <select value={form.gender} onChange={(e) => update('gender', e.target.value)} required>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <label>Formal Education (years) *</label>
          <input 
            type="number" 
            value={form.education_years} 
            onChange={(e) => update('education_years', e.target.value)} 
            placeholder="e.g. 12 (High School) or 16 (College)"
            min="0"
            max="30"
            required 
          />

          <label>Medical History & Comorbidities</label>
          <textarea 
            value={form.medical_history} 
            onChange={(e) => update('medical_history', e.target.value)} 
            placeholder="Cardiovascular disease, diabetes, stroke, hypertension, head trauma..."
          />

          <label>Family History of Dementia / Neurological Conditions</label>
          <textarea 
            value={form.family_history} 
            onChange={(e) => update('family_history', e.target.value)} 
            placeholder="First-degree relatives with Alzheimer's, vascular dementia, or Parkinson's..."
          />

          <label>Current Medications</label>
          <textarea 
            value={form.medications} 
            onChange={(e) => update('medications', e.target.value)} 
            placeholder="Prescription and OTC medications..."
          />

          {error && <div className="error-alert">{error}</div>}
          <div style={{ marginTop: 20 }}>
            <button className="btn btn-primary btn-lg" type="submit">
              Save Patient & Proceed to Assessment →
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
