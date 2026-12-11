import { useState } from "react";
import { Sparkles } from "lucide-react";

export default function AIConfidenceButton({ confidencePercent = null }) {
  const [showConfidence, setShowConfidence] = useState(false);

  const hasConfidence =
    typeof confidencePercent === "number" &&
    Number.isFinite(confidencePercent) &&
    confidencePercent >= 0 &&
    confidencePercent <= 100;

  const confidenceText = hasConfidence
    ? `${Number(confidencePercent.toFixed(1))}%`
    : "Not available";

  return (
    <button
      type="button"
      aria-pressed={showConfidence}
      onClick={() => setShowConfidence((visible) => !visible)}
      className="mb-6 inline-flex items-center gap-2 rounded-lg bg-[#002D62] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
    >
      <Sparkles size={17} aria-hidden="true" />
      <span>AI Confidence</span>
      <span aria-live="polite">
        {showConfidence ? `: ${confidenceText}` : ""}
      </span>
    </button>
  );
}