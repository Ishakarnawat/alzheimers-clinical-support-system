import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { apiGet, reportUrl, reviewAssessment, BASE } from '../api'

const STAGE_COLORS = {
  'Non Demented': '#10b981',
  'Very Mild Demented': '#3b82f6',
  'Mild Demented': '#f59e0b',
  'Moderate Demented': '#ef4444',
  'Severe Demented': '#7f1d1d',
  'normal': '#10b981',
  'mci': '#3b82f6',
  'mild': '#f59e0b',
  'moderate': '#ef4444',
  'severe': '#7f1d1d',
}

const STAGE_DISPLAY_NAMES = {
  'normal': 'Cognitively Normal',
  'mci': 'Mild Cognitive Impairment (MCI)',
  'mild': 'Mild Dementia',
  'moderate': 'Moderate Dementia',
  'severe': 'Severe Dementia',
  'Non Demented': 'Cognitively Normal',
  'Very Mild Demented': 'Mild Cognitive Impairment (MCI)',
  'Mild Demented': 'Mild Dementia',
  'Moderate Demented': 'Moderate Dementia',
}

export default function Result() {
  const { id } = useParams()
  const [a, setA] = useState(null)
  const [patient, setPatient] = useState(null)
  const [error, setError] = useState('')
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.85)
  const [notes, setNotes] = useState('')
  const [savingReview, setSavingReview] = useState(false)
  const [reviewMessage, setReviewMessage] = useState('')

  useEffect(() => {
    apiGet(`/api/assessments/${id}`)
      .then(assessmentData => {
        setA(assessmentData)
        setNotes(assessmentData.doctor_notes || '')
        return apiGet(`/api/patients/${assessmentData.patient_id}`)
      })
      .then(setPatient)
      .catch((e) => setError(e.message))
  }, [id])

  async function handleSaveReview(status) {
    setSavingReview(true)
    setReviewMessage('')
    try {
      const updated = await reviewAssessment(a.id, notes, status)
      setA(updated)
      setReviewMessage(`✓ Review recorded successfully as ${status.toUpperCase()} by ${updated.reviewed_by || 'Doctor'}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingReview(false)
    }
  }

  if (error) return <div className="container"><div className="error-alert">{error}</div></div>
  if (!a) return (
    <div className="container">
      <div className="card loading-card">
        <div className="spinner"></div>
        <p>Loading Explainable AI clinical diagnostic report...</p>
      </div>
    </div>
  )

  const xai = a.explainable_ai || {}
  const contributions = xai.feature_contributions || []

  // Stage probability chart data
  const probData = Object.entries(a.stage_probabilities || {})
    .map(([stage, p]) => ({
      stage: STAGE_DISPLAY_NAMES[stage] || stage,
      rawStage: stage,
      prob: Math.round(p * 1000) / 10
    }))

  // SHAP feature importance / contribution chart data
  const chartData = contributions.length > 0 
    ? contributions.slice(0, 8).map(c => ({
        feature: c.label || c.feature,
        value: c.percentage,
        direction: c.direction,
      }))
    : Object.entries(a.feature_importance || {})
        .slice(0, 8)
        .map(([feature, v]) => ({
          feature: feature.replace(/_/g, ' '),
          value: Math.round(v * 1000) / 10,
          direction: 'risk'
        }))

  const displayStageName = STAGE_DISPLAY_NAMES[a.predicted_stage] || a.predicted_stage.toUpperCase()

  return (
    <div className="container">
      {/* Patient Demographic Context Header */}
      {patient && (
        <div className="card" style={{ backgroundColor: '#f8fafc', borderColor: '#cbd5e1', padding: '16px 24px', marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span style={{ fontSize: 12, color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Patient Demographic Profile
              </span>
              <h2 style={{ margin: '4px 0 2px', color: '#0f172a' }}>
                {patient.full_name} <span style={{ fontSize: 16, color: '#64748b', fontWeight: 400 }}>(Patient #{patient.id})</span>
              </h2>
              <span style={{ fontSize: 13, color: '#475569' }}>
                Age: <strong>{patient.age} yrs</strong> • Gender: <strong>{patient.gender}</strong> • Education: <strong>{patient.education_years} yrs</strong> • Evaluator: <strong>{a.created_by || 'Doctor'}</strong>
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Link to={`/patients/${patient.id}/records`} className="btn btn-secondary" style={{ fontSize: 13, padding: '8px 14px' }}>
                View Patient History
              </Link>
              <a className="btn btn-primary" href={reportUrl(a.id)} target="_blank" rel="noreferrer" style={{ fontSize: 13, padding: '8px 14px' }}>
                📄 Download Official PDF
              </a>
            </div>
          </div>
        </div>
      )}

      {/* KPI Diagnostic Cards */}
      <div className="xai-kpi-grid">
        <div className="xai-kpi-card">
          <span className="kpi-label">Algorithmic Staging</span>
          <span className="kpi-val" style={{ color: STAGE_COLORS[a.predicted_stage] || '#2563eb', fontSize: 20 }}>
            {displayStageName}
          </span>
          <span className="kpi-sub">
            {a.mri_scan_id ? 'Multimodal Consensus (MRI + Tabular)' : 'Cognitive Testing Consensus'}
          </span>
        </div>

        <div className="xai-kpi-card">
          <span className="kpi-label">MMSE Score & Tier</span>
          <span className="kpi-val" style={{ fontSize: 20 }}>
            {a.mmse_score} / 30
          </span>
          <span className="kpi-sub">{xai.mmse_risk || 'Cognitive Screening Tier'}</span>
        </div>

        <div className="xai-kpi-card">
          <span className="kpi-label">MoCA Screening Score</span>
          <span className="kpi-val" style={{ fontSize: 20 }}>
            {a.moca_score} / 30
          </span>
          <span className="kpi-sub">{a.moca_score < 26 ? 'Executive Deficit Flagged' : 'Within Normal Range'}</span>
        </div>

        <div className="xai-kpi-card">
          <span className="kpi-label">Model Classification Score</span>
          <span className="kpi-val" style={{ fontSize: 20 }}>
            {xai.model_confidence ? `${xai.model_confidence}%` : `${Math.round((a.stage_probabilities?.[a.predicted_stage] || 0.8) * 100)}%`}
          </span>
          <span className="kpi-sub">Classifier Output Probability</span>
        </div>
      </div>

      {/* Clinical Diagnostic Reasoning Narrative */}
      {xai.clinical_reasoning && (
        <div className="card shadow-glow">
          <h3 style={{ margin: '0 0 6px', fontSize: 16, color: '#0f172a' }}>🩺 Clinical Decision Support Narrative</h3>
          <p className="subtitle" style={{ margin: '0 0 12px' }}>
            Attribution summary detailing clinical scores driving this algorithmic staging:
          </p>
          <div className="xai-reasoning-box" style={{ background: '#f8fafc', borderLeft: '4px solid #2563eb', padding: '12px 16px', borderRadius: 4, lineHeight: 1.6 }}>
            {xai.clinical_reasoning}
          </div>
        </div>
      )}

      {/* Structural Brain MRI & Grad-CAM Heatmap Visualizer */}
      {a.mri_heatmap_url ? (
        <div className="card shadow-glow">
          <div className="result-header" style={{ borderBottom: 'none', paddingBottom: 0, marginBottom: 12 }}>
            <div>
              <h3>🧠 Explainable AI: PyTorch Grad-CAM Brain MRI Attention Overlay</h3>
              <p className="subtitle">Visual attention overlay indicating spatial features that influenced deep learning model classification</p>
            </div>
            <span className="confidence-pill" style={{ background: '#e0f2fe', color: '#0369a1', padding: '4px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600 }}>
              Genuine Grad-CAM Layer-3 Features
            </span>
          </div>

          <div className="mri-visualizer-container" style={{ marginTop: 12, display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <div className="visualizer-card" style={{ flex: '1 1 320px', textAlign: 'center' }}>
              <h4>Grad-CAM Saliency Overlay Visualizer</h4>
              <div className="img-wrapper relative" style={{ maxWidth: 300, height: 300, margin: '0 auto' }}>
                <img 
                  src={`${BASE}${a.mri_heatmap_url}`} 
                  alt="Grad-CAM Brain Heatmap" 
                  style={{ width: '100%', height: '100%', borderRadius: 12, opacity: heatmapOpacity }} 
                />
              </div>
              <div className="slider-control" style={{ marginTop: 16 }}>
                <span style={{ fontSize: 13, color: '#475569' }}>Attention Map Opacity: {Math.round(heatmapOpacity * 100)}%</span>
                <input 
                  type="range" 
                  min="0.1" 
                  max="1.0" 
                  step="0.05"
                  value={heatmapOpacity}
                  onChange={(e) => setHeatmapOpacity(parseFloat(e.target.value))}
                  style={{ width: '100%', marginTop: 8 }}
                />
              </div>
            </div>

            <div className="visualizer-card" style={{ flex: '1 1 360px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <h4>Structural MRI Context</h4>
              <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.6 }}>
                The displayed heatmap was generated via genuine gradient-weighted class activation mapping (Grad-CAM)
                on the convolutional feature activations of the 2D MRI slice.
              </p>
              <div style={{ background: '#f8fafc', padding: 14, borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }}>
                <p style={{ margin: '0 0 6px' }}><strong>Image Processing:</strong> 224×224 normalized grayscale slice</p>
                <p style={{ margin: '0 0 6px' }}><strong>Target Layer:</strong> PyTorch CNN ResNet Layer-3</p>
                <p style={{ margin: 0, color: '#64748b' }}>
                  <em>Note: Regional anatomical atrophy percentages (e.g. volumetric hippocampus segmentation) require 3D T1 MRI with FreeSurfer processing and are intentionally not fabricated.</em>
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="card shadow-glow" style={{ padding: '20px 24px', background: '#f8fafc', borderLeft: '4px solid #64748b' }}>
          <h4 style={{ margin: '0 0 4px', color: '#1e293b' }}>🧠 Structural MRI Status</h4>
          <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>
            No brain MRI scan was attached to this assessment record. Diagnostic staging is computed exclusively from validated tabular cognitive and functional instruments (MMSE, MoCA, ADL). To run deep learning image analysis, upload an MRI in the MRI Analyzer and link it to an assessment.
          </p>
        </div>
      )}

      {/* Model Probabilities & SHAP Attribution Charts Grid */}
      <div className="grid2" style={{ marginTop: 24 }}>
        <div className="card shadow-glow">
          <h3>Stage Output Probabilities (%)</h3>
          <p className="subtitle">Model Staging Probability Distribution</p>
          <div style={{ width: '100%', height: 280, marginTop: 12 }}>
            <ResponsiveContainer>
              <BarChart data={probData}>
                <XAxis dataKey="stage" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }} />
                <Bar dataKey="prob" radius={[6, 6, 0, 0]}>
                  {probData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={STAGE_COLORS[entry.rawStage] || '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card shadow-glow">
          <h3>SHAP Feature Attributions (%)</h3>
          <p className="subtitle">Relative Feature Influence on Classification</p>
          <div style={{ width: '100%', height: 280, marginTop: 12 }}>
            <ResponsiveContainer>
              <BarChart data={chartData} layout="vertical">
                <XAxis type="number" stroke="#94a3b8" domain={[0, 'dataMax + 5']} />
                <YAxis type="category" dataKey="feature" width={140} stroke="#94a3b8" tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }} />
                <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell 
                      key={`c-${index}`} 
                      fill={entry.direction === 'protective' ? '#10b981' : '#f59e0b'} 
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed SHAP Contributions Table */}
      {contributions.length > 0 && (
        <div className="card shadow-glow" style={{ marginTop: 24 }}>
          <h3>📊 Detailed Feature Attribution Matrix</h3>
          <p className="subtitle">Individual clinical metrics and risk vs. protective directions</p>
          
          <div className="xai-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Clinical Biomarker</th>
                  <th>Patient Value</th>
                  <th>Relative Attribution</th>
                  <th>Directional Impact</th>
                  <th>Clinical Interpretation</th>
                </tr>
              </thead>
              <tbody>
                {contributions.map((c, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 600 }}>{c.label || c.feature}</td>
                    <td>{c.value}</td>
                    <td style={{ fontWeight: 700 }}>{c.contribution}</td>
                    <td>
                      <span className={c.direction === 'risk' ? 'badge-risk' : c.direction === 'protective' ? 'badge-protective' : 'badge-neutral'}>
                        {c.direction === 'risk' ? '⚠️ Risk Factor' : c.direction === 'protective' ? '🛡️ Protective' : 'Neutral'}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>{c.impact}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Clinician Review & Decision Sign-Off Card */}
      <div className="card shadow-glow" style={{ marginTop: 24, border: '2px solid #3b82f6' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, color: '#0f172a' }}>👨‍⚕️ Clinician Diagnostic Review & Sign-Off</h3>
            <p className="subtitle" style={{ margin: '4px 0 0' }}>Record your physician review, clinical impression, and confirmed diagnostic status</p>
          </div>
          <div>
            <span style={{ 
              padding: '6px 12px', 
              borderRadius: 6, 
              fontWeight: 700, 
              fontSize: 12, 
              background: a.review_status === 'confirmed' ? '#dcfce7' : a.review_status === 'reviewed' ? '#dbeafe' : '#fef9c3',
              color: a.review_status === 'confirmed' ? '#15803d' : a.review_status === 'reviewed' ? '#1d4ed8' : '#854d0e',
            }}>
              STATUS: {(a.review_status || 'Pending Review').toUpperCase()}
            </span>
          </div>
        </div>

        {a.reviewed_by && (
          <p style={{ fontSize: 13, color: '#475569', marginBottom: 12 }}>
            Last reviewed by <strong>Dr. {a.reviewed_by}</strong> on {a.reviewed_at ? new Date(a.reviewed_at).toLocaleDateString() : 'recent'}.
          </p>
        )}

        <label style={{ fontWeight: 600 }}>Physician Clinical Impression & Follow-up Notes:</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Enter formal clinician diagnostic impression, differential diagnoses, or patient care instructions..."
          rows="4"
          style={{ width: '100%', marginTop: 6 }}
        />

        {reviewMessage && (
          <div style={{ padding: '8px 12px', background: '#ecfdf5', color: '#065f46', borderRadius: 6, marginTop: 12, fontSize: 13 }}>
            {reviewMessage}
          </div>
        )}

        <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
          <button 
            type="button" 
            onClick={() => handleSaveReview('reviewed')} 
            className="btn btn-secondary"
            disabled={savingReview}
          >
            {savingReview ? 'Saving...' : 'Save Notes (Under Review)'}
          </button>
          <button 
            type="button" 
            onClick={() => handleSaveReview('confirmed')} 
            className="btn btn-primary"
            disabled={savingReview}
          >
            {savingReview ? 'Saving...' : '✓ Confirm Diagnostic Decision & Sign Off'}
          </button>
        </div>
      </div>

      {/* Clinical Recommendations & Next Steps */}
      <div className="card shadow-glow" style={{ marginTop: 24 }}>
        <h3>Suggested Clinical Guidelines & Care Protocols</h3>
        <ul className="recommendations-list">
          {(a.recommendations || []).map((r, i) => (
            <li key={i} className="rec-item">
              <span className="rec-bullet">✓</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
