import React, { useEffect, useState } from 'react';
import AnalysedLogsTable from '../../AnalysedLogsTable.jsx';
import AnalysedLogsets from './AnalysedLogsets.jsx';

export default function ThreatDetectionWorkspace({
  initialLogset = null,
  refreshToken = 0,
  onJobDeleted,
  onInspectEvent,
  onSelectJob,
}) {
  const [selectedLogset, setSelectedLogset] = useState(initialLogset);

  useEffect(() => {
    if (initialLogset && !selectedLogset) {
      setSelectedLogset(initialLogset);
    }
  }, [initialLogset, selectedLogset]);

  const handleOpenLogset = (job) => {
    setSelectedLogset(job);
    onSelectJob?.(job);
  };

  const handleBack = () => {
    setSelectedLogset(null);
    onSelectJob?.(null);
  };

  if (!selectedLogset) {
    return (
      <AnalysedLogsets
        onOpenLogset={handleOpenLogset}
        onJobDeleted={onJobDeleted}
        refreshToken={refreshToken}
      />
    );
  }

  return (
    <AnalysedLogsTable
      job={selectedLogset}
      refreshToken={refreshToken}
      onBack={handleBack}
      onSelectEvent={(ev) => onInspectEvent?.(ev, selectedLogset)}
    />
  );
}
