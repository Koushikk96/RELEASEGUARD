import { describe, it, expect } from 'vitest';
import { buildEnvironmentComparison } from '../services/environmentService.js';
import { fingerprintSecret } from '../utils/crypto.js';

describe('Environment Comparison & Secret Masking', () => {
  it('identifies MATCH, MISSING, and DRIFT accurately across environments', () => {
    const fpSame = fingerprintSecret('super-secret-value-123');
    const fpDiff = fingerprintSecret('different-prod-secret-999');

    const records = [
      // Consistent non-secret
      ...['Development', 'Staging', 'Production'].map((env) => ({
        _id: `api-${env}`,
        environment: env,
        key: 'API_URL',
        isSecret: false,
        required: true,
        plainValue: 'https://api.example.com',
      })),
      // Drifting non-secret
      { _id: 'ff-dev', environment: 'Development', key: 'FEATURE_FLAG', isSecret: false, required: false, plainValue: 'Enabled' },
      { _id: 'ff-stg', environment: 'Staging', key: 'FEATURE_FLAG', isSecret: false, required: false, plainValue: 'Disabled' },
      { _id: 'ff-prd', environment: 'Production', key: 'FEATURE_FLAG', isSecret: false, required: false, plainValue: 'Enabled' },
      // Missing required key in Production
      { _id: 'r-dev', environment: 'Development', key: 'REDIS_URL', isSecret: false, required: true, plainValue: 'redis://dev' },
      { _id: 'r-stg', environment: 'Staging', key: 'REDIS_URL', isSecret: false, required: true, plainValue: 'redis://dev' },
      // Matching secret across all 3 envs
      ...['Development', 'Staging', 'Production'].map((env) => ({
        _id: `jwt-${env}`,
        environment: env,
        key: 'JWT_SECRET',
        isSecret: true,
        required: true,
        plainValue: '',
        secretFingerprint: fpSame,
      })),
      // Mismatching secret in Production
      { _id: 's-dev', environment: 'Development', key: 'SIGNING_KEY', isSecret: true, required: true, plainValue: '', secretFingerprint: fpSame },
      { _id: 's-stg', environment: 'Staging', key: 'SIGNING_KEY', isSecret: true, required: true, plainValue: '', secretFingerprint: fpSame },
      { _id: 's-prd', environment: 'Production', key: 'SIGNING_KEY', isSecret: true, required: true, plainValue: '', secretFingerprint: fpDiff },
    ];

    const result = buildEnvironmentComparison(records);
    const byKey = Object.fromEntries(result.rows.map((r) => [r.key, r]));

    expect(byKey.API_URL.comparisonStatus).toBe('MATCH');
    expect(byKey.FEATURE_FLAG.comparisonStatus).toBe('DRIFT');
    expect(byKey.REDIS_URL.comparisonStatus).toBe('MISSING');
    expect(byKey.REDIS_URL.missingEnvironments).toEqual(['Production']);
    expect(byKey.JWT_SECRET.comparisonStatus).toBe('MATCH');
    expect(byKey.JWT_SECRET.environments.Production.displayValue).toBe('Set');
    expect(byKey.SIGNING_KEY.comparisonStatus).toBe('DRIFT');
    expect(byKey.SIGNING_KEY.environments.Production.displayValue).toBe('Set');

    expect(result.summary.missingRequiredByEnv.Production).toEqual(['REDIS_URL']);
    expect(result.summary.driftingKeyNames).toContain('FEATURE_FLAG');
    expect(result.summary.driftingKeyNames).toContain('SIGNING_KEY');

    // Guarantee raw secrets and fingerprints never appear anywhere in serialized output
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain('super-secret-value-123');
    expect(serialized).not.toContain('different-prod-secret-999');
    expect(serialized).not.toContain(fpSame);
    expect(serialized).not.toContain(fpDiff);
  });
});
