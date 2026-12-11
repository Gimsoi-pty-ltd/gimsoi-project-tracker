import './PredictedCompletionCard.css'

export default function PredictedCompletionCard({
  estimatedDate = '',
  status = 'On Track',
  baselineLabel = 'Baseline',
  baselineValue = '',
  aheadText = '',
  progress = 0,
  nextLabel = 'NEXT UP',
  nextValue = '',
  infoText = 'Predicted date based on your current progress and velocity.',
}) {
  return (
    <div className="predicted-card">
      <div className="predicted-header">
        <div>
          <h3>Predicted Completion</h3>
          <p>Based on your current progress</p>
        </div>
        <span className="info-icon" title={infoText}>ⓘ</span>
      </div>
      <div className="predicted-body">
        <div className="predicted-date-row">
          <h1>{estimatedDate}</h1>
          {status && <span className="on-track-badge">{status}</span>}
        </div>
        <div className="predicted-baseline-row">
          <span>{baselineLabel}: {baselineValue}</span>
          {aheadText && <span className="ahead-text">{aheadText}</span>}
        </div>
        <div className="predicted-progress-label">
          <span>Progress</span>
          <span>{progress}%</span>
        </div>
        <div className="predicted-progress-bar">
          <div className="predicted-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="predicted-footer">
          <p className="next-label">{nextLabel}</p>
          <p className="next-value">{nextValue}</p>
        </div>
      </div>
    </div>
  )
}
