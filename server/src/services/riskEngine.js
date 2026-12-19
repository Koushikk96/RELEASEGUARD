import { Deployment } from '../models/Deployment.js';
import { Incident } from '../models/Incident.js';
import {
  RISK_POINTS,
  RISK_THRESHOLDS,
  UNRESOLVED_INCIDENT_STATUSES,
} from '../utils/constants.js';
import { compareEnvironments } from './environmentService.js';

export function classifyRiskScore(score) {
  if (score <= RISK_THRESHOLDS.LOW_MAX) return 'LOW';
  if (score <= RISK_THRESHOLDS.MEDIUM_MAX) return 'MEDIUM';
  if (score <= RISK_THRESHOLDS.HIGH_MAX) return 'HIGH';
  return 'CRITICAL';
}

export function readinessForClassification(classification) {
  if (classification === 'LOW') return 'READY';
  if (classification === 'MEDIUM') return 'CAUTION';
  return 'BLOCKED';
}

/**
 * Pure, deterministic, explainable deployment risk scoring engine.
 *
 * Score range: 0–100 (clamped).
 * Each risk factor can be counted at most once (deduplicated via `seenCodes`).
 *
 * Input contract:
 * {
 *   environment: 'Development' | 'Staging' | 'Production',
 *   testResults: { passed, failed, skipped, total },
 *   hasRollbackPlan: boolean,
 *   missingRequiredEnvKeys: string[],
 *   driftingEnvKeys: string[],
 *   nonTargetSkewKeys?: string[],
 *   unresolvedCriticalIncidents: Array<{ id?, title } | string> | number,
 * }
 */
export function evaluateDeploymentRisk(input = {}) {
  const environment = input.environment || 'Production';
  const failedTestsCount = Math.max(0, Number(input.testResults?.failed) || 0);
  const hasRollbackPlan = Boolean(input.hasRollbackPlan);
  const missingRequiredEnvKeys = Array.from(
    new Set((input.missingRequiredEnvKeys || []).filter(Boolean))
  );
  const driftingEnvKeys = Array.from(new Set((input.driftingEnvKeys || []).filter(Boolean)));
  const nonTargetSkewKeys = Array.from(
    new Set(
      (input.nonTargetSkewKeys || []).filter(
        (key) => key && !missingRequiredEnvKeys.includes(key) && !driftingEnvKeys.includes(key)
      )
    )
  );
  const unresolvedCriticalCount = Array.isArray(input.unresolvedCriticalIncidents)
    ? input.unresolvedCriticalIncidents.length
    : Math.max(0, Number(input.unresolvedCriticalIncidents) || 0);

  const factors = [];
  const checks = [];
  const seenCodes = new Set();

  const addFactor = (factor) => {
    if (seenCodes.has(factor.code)) return;
    seenCodes.add(factor.code);
    factors.push(factor);
  };

  // 1. Failed tests (+25)
  if (failedTestsCount > 0) {
    addFactor({
      code: 'FAILED_TESTS',
      label: 'Failed test suite',
      points: RISK_POINTS.FAILED_TESTS,
      severity: 'high',
      description: `${failedTestsCount} automated test${failedTestsCount === 1 ? '' : 's'} failed in the latest pipeline run.`,
      recommendation: 'Resolve all failing tests and re-run the test suite before promoting this release.',
    });
    checks.push({ code: 'FAILED_TESTS', label: 'Automated tests passing', passed: false, points: RISK_POINTS.FAILED_TESTS });
  } else {
    checks.push({ code: 'FAILED_TESTS', label: 'Automated tests passing', passed: true, points: 0 });
  }

  // 2. Missing required environment variables (+20)
  if (missingRequiredEnvKeys.length > 0) {
    const keyPreview = missingRequiredEnvKeys.slice(0, 5).join(', ');
    const overflow = missingRequiredEnvKeys.length > 5 ? ` (+${missingRequiredEnvKeys.length - 5} more)` : '';
    addFactor({
      code: 'MISSING_ENV_VARS',
      label: 'Missing required environment variables',
      points: RISK_POINTS.MISSING_ENV_VARS,
      severity: 'high',
      description: `${missingRequiredEnvKeys.length} required key${missingRequiredEnvKeys.length === 1 ? ' is' : 's are'} missing in ${environment}: ${keyPreview}${overflow}.`,
      recommendation: `Provision missing required variables (${keyPreview}${overflow}) in ${environment} prior to rollout.`,
    });
    checks.push({ code: 'MISSING_ENV_VARS', label: `Required ${environment} env vars present`, passed: false, points: RISK_POINTS.MISSING_ENV_VARS });
  } else {
    checks.push({ code: 'MISSING_ENV_VARS', label: `Required ${environment} env vars present`, passed: true, points: 0 });
  }

  // 3. Unresolved critical incidents (+25)
  if (unresolvedCriticalCount > 0) {
    addFactor({
      code: 'UNRESOLVED_CRITICAL_INCIDENTS',
      label: 'Unresolved critical incidents',
      points: RISK_POINTS.UNRESOLVED_CRITICAL_INCIDENTS,
      severity: 'critical',
      description: `${unresolvedCriticalCount} unresolved critical incident${unresolvedCriticalCount === 1 ? '' : 's'} currently affect this project.`,
      recommendation: 'Investigate and resolve or mitigate active critical incidents before releasing changes.',
    });
    checks.push({ code: 'UNRESOLVED_CRITICAL_INCIDENTS', label: 'No active critical incidents', passed: false, points: RISK_POINTS.UNRESOLVED_CRITICAL_INCIDENTS });
  } else {
    checks.push({ code: 'UNRESOLVED_CRITICAL_INCIDENTS', label: 'No active critical incidents', passed: true, points: 0 });
  }

  // 4. Missing rollback plan (+15)
  if (!hasRollbackPlan) {
    addFactor({
      code: 'MISSING_ROLLBACK_PLAN',
      label: 'Missing rollback plan',
      points: RISK_POINTS.MISSING_ROLLBACK_PLAN,
      severity: 'medium',
      description: 'No documented rollback procedure is attached to this deployment.',
      recommendation: 'Configure and verify a rollback plan (including target fallback version) before proceeding.',
    });
    checks.push({ code: 'MISSING_ROLLBACK_PLAN', label: 'Rollback plan verified', passed: false, points: RISK_POINTS.MISSING_ROLLBACK_PLAN });
  } else {
    checks.push({ code: 'MISSING_ROLLBACK_PLAN', label: 'Rollback plan verified', passed: true, points: 0 });
  }

  // 5. Environment configuration inconsistency (+15)
  // Avoids double-counting keys solely flagged as missing-required in the target env.
  const hasValueDrift = driftingEnvKeys.length > 0;
  const hasOtherSkew = nonTargetSkewKeys.length > 0;
  if (hasValueDrift || hasOtherSkew) {
    const details = [];
    if (hasValueDrift) {
      const preview = driftingEnvKeys.slice(0, 4).join(', ');
      details.push(`${driftingEnvKeys.length} key${driftingEnvKeys.length === 1 ? '' : 's'} have mismatched values (${preview})`);
    }
    if (hasOtherSkew) {
      const preview = nonTargetSkewKeys.slice(0, 4).join(', ');
      details.push(`${nonTargetSkewKeys.length} key${nonTargetSkewKeys.length === 1 ? '' : 's'} absent in sibling environments (${preview})`);
    }
    addFactor({
      code: 'CONFIG_INCONSISTENCY',
      label: 'Environment configuration inconsistency',
      points: RISK_POINTS.CONFIG_INCONSISTENCY,
      severity: 'medium',
      description: `Configuration drift detected: ${details.join('; ')}.`,
      recommendation: 'Synchronize environment configuration across Development, Staging, and Production to eliminate drift.',
    });
    checks.push({ code: 'CONFIG_INCONSISTENCY', label: 'Environments synchronized', passed: false, points: RISK_POINTS.CONFIG_INCONSISTENCY });
  } else {
    checks.push({ code: 'CONFIG_INCONSISTENCY', label: 'Environments synchronized', passed: true, points: 0 });
  }

  const rawScore = factors.reduce((sum, f) => sum + f.points, 0);
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  const classification = classifyRiskScore(score);
  const readiness = readinessForClassification(classification);
  const recommendations = Array.from(new Set(factors.map((f) => f.recommendation)));

  return {
    score,
    classification,
    readiness,
    factors,
    checks,
    recommendations,
    evaluatedAt: new Date().toISOString(),
    inputs: {
      environment,
      failedTestsCount,
      hasRollbackPlan,
      missingRequiredEnvCount: missingRequiredEnvKeys.length,
      driftingEnvKeyCount: driftingEnvKeys.length,
      nonTargetSkewKeyCount: nonTargetSkewKeys.length,
      unresolvedCriticalIncidentCount: unresolvedCriticalCount,
    },
  };
}

/**
 * Computes live risk assessment for a single deployment using current DB state.
 */
export function buildRiskInputForDeployment({ deployment, envComparison, criticalIncidentCount }) {
  const missingRequiredEnvKeys = envComparison?.summary?.missingRequiredByEnv?.[deployment.environment] || [];
  const driftingEnvKeys = envComparison?.summary?.driftingKeyNames || [];
  const allSkewKeys = envComparison?.summary?.skewKeyNames || [];
  const nonTargetSkewKeys = allSkewKeys.filter((k) => !missingRequiredEnvKeys.includes(k));

  return {
    environment: deployment.environment,
    testResults: deployment.testResults || {},
    hasRollbackPlan: Boolean(deployment.hasRollbackPlan),
    missingRequiredEnvKeys,
    driftingEnvKeys,
    nonTargetSkewKeys,
    unresolvedCriticalIncidents: criticalIncidentCount,
  };
}

export async function assessDeploymentRisk(deployment, { persistSnapshot = false } = {}) {
  const projectId = deployment.project?._id || deployment.project;
  const [envComparison, criticalIncidentCount] = await Promise.all([
    compareEnvironments(projectId),
    Incident.countDocuments({
      project: projectId,
      severity: 'Critical',
      status: { $in: UNRESOLVED_INCIDENT_STATUSES },
    }),
  ]);

  const input = buildRiskInputForDeployment({
    deployment,
    envComparison,
    criticalIncidentCount,
  });
  const result = evaluateDeploymentRisk(input);

  if (persistSnapshot && deployment._id) {
    await Deployment.updateOne(
      { _id: deployment._id },
      {
        $set: {
          riskSnapshot: {
            score: result.score,
            classification: result.classification,
            readiness: result.readiness,
            evaluatedAt: new Date(result.evaluatedAt),
          },
        },
      }
    );
  }

  return result;
}

/**
 * Batch evaluates risk for multiple deployments without N+1 queries.
 */
export async function evaluateDeploymentsBatch(deployments) {
  if (!deployments.length) return [];

  const uniqueProjectIds = Array.from(
    new Set(deployments.map((d) => String(d.project?._id || d.project)))
  );

  const [envEntries, incidentCounts] = await Promise.all([
    Promise.all(
      uniqueProjectIds.map(async (pid) => [pid, await compareEnvironments(pid)])
    ),
    Incident.aggregate([
      {
        $match: {
          project: { $in: deployments.map((d) => d.project?._id || d.project) },
          severity: 'Critical',
          status: { $in: UNRESOLVED_INCIDENT_STATUSES },
        },
      },
      { $group: { _id: '$project', count: { $sum: 1 } } },
    ]),
  ]);

  const envMap = new Map(envEntries);
  const incMap = new Map(incidentCounts.map((row) => [String(row._id), row.count]));

  return deployments.map((deployment) => {
    const pid = String(deployment.project?._id || deployment.project);
    const input = buildRiskInputForDeployment({
      deployment,
      envComparison: envMap.get(pid),
      criticalIncidentCount: incMap.get(pid) || 0,
    });
    const risk = evaluateDeploymentRisk(input);
    return {
      ...deployment,
      risk,
    };
  });
}
