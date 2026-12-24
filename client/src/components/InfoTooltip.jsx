import React from 'react';
import { Info } from 'lucide-react';

export default function InfoTooltip({ text }) {
  if (!text) return null;

  return (
    <span
      className="info-tooltip"
      tabIndex={0}
      role="img"
      aria-label={text}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <Info size={13} aria-hidden="true" />
      <span className="info-tooltip-bubble" role="tooltip">
        {text}
      </span>
    </span>
  );
}
