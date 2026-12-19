import { describe, it, expect } from 'vitest';
import { evaluateDeploymentRisk, classifyRiskScore, readinessForClassification } from '../services/riskEngine.js';

describe('Deterministic Risk Scoring Engine', () => {
  it('returns 0 (LOW / READY) when all checks pass', () => {
    const result = evaluateDeploymentRisk({
      environment: 'Production',
      testResults: { passed: 120, failed: 0, skipped: 0 },
      hasRollbackPlan: true,
      missingRequiredEnvKeys: [],
      driftingEnvKeys: [],
      unresolvedCriticalIncidents: 0,
    });

    expect(result.score).toBe(0);
    expect(result.classification).toBe('LOW');
    expect(result.readiness).toBe('READY');
    expect(result.factors).toHaveLength(0);
    expect(result.recommendations).toHaveLength(0);
    expect(result.checks.every((c) => c.passed)).toBe(true);
  });

  it('scores each individual factor accurately with no duplicates', () => {
    expect(
      evaluateDeploymentRisk({
        testResults: { passed: 50, failed: 3 },
        hasRollbackPlan: true,
      }).score
    ).toBe(25);

    expect(
      evaluateDeploymentRisk({
        hasRollbackPlan: true,
        missingRequiredEnvKeys: ['API_KEY', 'REDIS_URL', 'API_KEY'],
      }).score
    ).toBe(20);

    expect(
      evaluateDeploymentRisk({
        hasRollbackPlan: true,
        unresolvedCriticalIncidents: 5, // must count +25 once, not 125!
      }).score
    ).toBe(25);

    expect(
      evaluateDeploymentRisk({
        hasRollbackPlan: false,
      }).score
    ).toBe(15);

    expect(
      evaluateDeploymentRisk({
        hasRollbackPlan: true,
        driftingEnvKeys: ['FEATURE_FLAG', 'LOG_LEVEL'],
      }).score
    ).toBe(15);
  });

  it('matches exact sum of combined factors and clamps at 100', () => {
    const partial = evaluateDeploymentRisk({
      testResults: { failed: 2 },
      hasRollbackPlan: false,
      driftingEnvKeys: ['FEATURE_FLAG'],
    });
    expect(partial.score).toBe(55); // 25 + 15 + 15
    expect(partial.classification).toBe('HIGH');
    expect(partial.readiness).toBe('BLOCKED');
    expect(partial.factors.map((f) => f.code)).toEqual([
      'FAILED_TESTS',
      'MISSING_ROLLBACK_PLAN',
      'CONFIG_INCONSISTENCY',
    ]);

    const max = evaluateDeploymentRisk({
      testResults: { failed: 12 },
      missingRequiredEnvKeys: ['DB_URL'],
      unresolvedCriticalIncidents: 3,
      hasRollbackPlan: false,
      driftingEnvKeys: ['MODE'],
    });
    expect(max.score).toBe(100);
    expect(max.classification).toBe('CRITICAL');
    expect(max.readiness).toBe('BLOCKED');
  });

  it('respects exact classification boundaries', () => {
    expect(classifyRiskScore(0)).toBe('LOW');
    expect(classifyRiskScore(24)).toBe('LOW');
    expect(classifyRiskScore(25)).toBe('MEDIUM');
    expect(classifyRiskScore(49)).toBe('MEDIUM');
    expect(classifyRiskScore(50)).toBe('HIGH');
    expect(classifyRiskScore(74)).toBe('HIGH');
    expect(classifyRiskScore(75)).toBe('CRITICAL');
    expect(classifyRiskScore(100)).toBe('CRITICAL');

    expect(readinessForClassification('LOW')).toBe('READY');
    expect(readinessForClassification('MEDIUM')).toBe('CAUTION');
    expect(readinessForClassification('HIGH')).toBe('BLOCKED');
    expect(readinessForClassification('CRITICAL')).toBe('BLOCKED');
  });

  it('does not double-count missing required target-env keys as config inconsistency', () => {
    const result = evaluateDeploymentRisk({
      environment: 'Production',
      hasRollbackPlan: true,
      missingRequiredEnvKeys: ['REDIS_URL'],
      driftingEnvKeys: [],
      nonTargetSkewKeys: ['REDIS_URL'], // same key filtered out
    });
    expect(result.score).toBe(20);
    expect(result.factors).toHaveLength(1);
    expect(result.factors[0].code).toBe('MISSING_ENV_VARS');
  });

  it('produces deterministic results across repeated invocations', () => {
    const input = {
      environment: 'Staging',
      testResults: { passed: 40, failed: 1 },
      hasRollbackPlan: false,
      missingRequiredEnvKeys: ['STRIPE_KEY'],
      driftingEnvKeys: [],
      unresolvedCriticalIncidents: 0,
    };
    const r1 = evaluateDeploymentRisk(input);
    const r2 = evaluateDeploymentRisk(input);
    expect(r1.score).toBe(r2.score);
    expect(r1.classification).toBe(r2.classification);
    expect(r1.factors).toEqual(r2.factors);
    expect(r1.recommendations).toEqual(r2.recommendations);
  });
});
