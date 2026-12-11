cat > src/components/PredictedCompletionCard.jsx <<'EOF'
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
}) {
  return (
    <div className="predicted-card">
      <div className="predicted-header">
        <h3>Predicted Completion</h3>
        <p>Based on your current progress</p>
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
          <div
            className="predicted-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="predicted-footer">
          <p className="next-label">{nextLabel}</p>
          <p className="next-value">{nextValue}</p>
        </div>
      </div>
    </div>
  )
}
EOF