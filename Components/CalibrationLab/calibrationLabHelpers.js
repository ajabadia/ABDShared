/**
 * @file calibrationLabHelpers.js
 * @brief Utilidades de análisis delta dB y sesión de calibración hardware/software.
 */

export function computeDeltaDb(refLinear, testLinear) {
  const safeRef = Math.max(1e-9, Math.abs(Number(refLinear ?? 0)));
  const safeTest = Math.max(1e-9, Math.abs(Number(testLinear ?? 0)));
  return 20 * Math.log10(safeTest / safeRef);
}

export function createCalibrationSession({ targetName = 'Synth', parameters = [] } = {}) {
  const points = [];
  const paramList = Array.isArray(parameters) ? parameters.slice() : [];

  const recordPoint = ({ paramId, expectedValue, measuredValue, refLinear = null, testLinear = null }) => {
    const absErr = Math.abs(Number(measuredValue ?? 0) - Number(expectedValue ?? 0));
    const deltaDb = (refLinear !== null && testLinear !== null) ? computeDeltaDb(refLinear, testLinear) : null;
    const entry = { paramId: String(paramId || ''), expectedValue, measuredValue, absErr, deltaDb };
    points.push(entry);
    return entry;
  };

  const evaluateTolerance = ({ maxAbsError = 0.05, maxDbError = 1.0 } = {}) => {
    const failures = points.filter((p) => {
      if (p.absErr > maxAbsError) return true;
      if (p.deltaDb !== null && Math.abs(p.deltaDb) > maxDbError) return true;
      return false;
    });
    return {
      ok: failures.length === 0,
      total: points.length,
      failedCount: failures.length,
      failures,
    };
  };

  const getSummary = () => ({
    targetName,
    parameterCount: paramList.length,
    recordedPoints: points.length,
    points: points.slice(),
  });

  const reset = () => { points.length = 0; };

  return { recordPoint, evaluateTolerance, getSummary, reset };
}
