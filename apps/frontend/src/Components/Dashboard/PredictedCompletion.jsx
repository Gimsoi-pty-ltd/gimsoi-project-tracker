import React, { useState, useEffect } from "react";
import "./PredictedCompletion.css";

function PredictedCompletion() {
  const [data, setData] = useState({
    predictedDate: "18 Dec 2026",
    baselineDate: "21 Dec 2026",
    daysAhead: 3,
    confidence: 92,
    status: "On track",
    nextDelivery: "Platform UAT sign-off - 27 Nov",
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function fetchLiveData() {
      try {
        const res = await fetch("/api/predicted-completion");

        // FIX 2: Check if API actually succeeded
        if (!res.ok) {
          throw new Error("API not ready");
        }

        const live = await res.json();

        if (isMounted && live && live.predictedDate) {
          // FIX 1: Merge live data, don't overwrite everything
          setData((prev) => ({
            ...prev,
            ...live,
          }));
        }
      } catch (err) {
        console.log("API not ready yet, using fallback data", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchLiveData();

    return () => {
      isMounted = false;
    };
  }, []);

  // FIX 3: Calculate days ahead from real dates, don't hardcode it
  const calcDaysAhead = () => {
    const predicted = new Date(data.predictedDate);
    const baseline = new Date(data.baselineDate);
    if (isNaN(predicted) || isNaN(baseline)) return data.daysAhead;
    const diff = Math.round((baseline - predicted) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const daysAhead = calcDaysAhead();
  const daysText =
    daysAhead > 0
      ? `${daysAhead} days ahead`
      : daysAhead === 0
      ? "On baseline"
      : `${Math.abs(daysAhead)} days behind`;

  if (loading) {
    return (
      <div className="predicted-card">
        <div className="predicted-header">
          <h3>Predicted Completion</h3>
          <p>Portfolio forecast - current delivery trajectory</p>
        </div>
        <div className="predicted-body">
          <p>Loading live data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="predicted-card">
      <div className="predicted-header">
        <h3>Predicted Completion</h3>
        <p>Portfolio forecast - current delivery trajectory</p>
      </div>

      <div className="predicted-body">
        <div className="predicted-date-row">
          <h1>{data.predictedDate}</h1>
          <span className="on-track-badge">{data.status}</span>
        </div>

        <div className="predicted-baseline-row">
          <span>Baseline: {data.baselineDate}</span>
          <span className="ahead-text">{daysText}</span>
        </div>

        <div className="predicted-progress-label">
          <span>On-time confidence</span>
          <span>{data.confidence}%</span>
        </div>

        <div className="predicted-progress-bar">
          <div
            className="predicted-progress-fill"
            style={{ width: `${data.confidence}%` }}
          ></div>
        </div>

        <div className="predicted-footer">
          <p className="next-label">NEXT DELIVERY DATE</p>
          <p className="next-value">{data.nextDelivery}</p>
        </div>
      </div>
    </div>
  );
}

export default PredictedCompletion;