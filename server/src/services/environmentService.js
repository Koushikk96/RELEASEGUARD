import { EnvironmentConfig } from '../models/EnvironmentConfig.js';
import { ENVIRONMENTS } from '../utils/constants.js';
import { fingerprintSecret, compareFingerprints, SECRET_MASK } from '../utils/crypto.js';
import { ApiError } from '../utils/ApiError.js';
import { logAudit } from './auditService.js';

function sanitizeConfigRecord(doc) {
  return {
    _id: doc._id,
    project: doc.project,
    environment: doc.environment,
    key: doc.key,
    isSecret: doc.isSecret,
    required: doc.required,
    // Never expose raw secrets or fingerprints in API responses.
    displayValue: doc.isSecret ? SECRET_MASK : doc.plainValue,
    isPresent: doc.isSecret ? Boolean(doc.secretFingerprint) : doc.plainValue !== undefined && doc.plainValue !== '',
    description: doc.description,
    updatedBy: doc.updatedBy,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function listEnvironmentConfigs(projectId, environment = null) {
  const filter = { project: projectId };
  if (environment && ENVIRONMENTS.includes(environment)) {
    filter.environment = environment;
  }
  const records = await EnvironmentConfig.find(filter)
    .select('+secretFingerprint')
    .populate('updatedBy', 'name email')
    .sort({ key: 1, environment: 1 })
    .lean();

  return records.map(sanitizeConfigRecord);
}

export async function upsertEnvironmentConfig({ project, data, user, ipAddress }) {
  const key = data.key.toUpperCase().trim();
  const existing = await EnvironmentConfig.findOne({
    project: project._id,
    environment: data.environment,
    key,
  }).select('+secretFingerprint');

  const isSecret = Boolean(data.isSecret);
  const updateFields = {
    isSecret,
    required: data.required ?? true,
    description: data.description || '',
    updatedBy: user._id,
  };

  if (isSecret) {
    // Store only an irreversible HMAC-SHA256 fingerprint — never plaintext secret.
    updateFields.plainValue = '';
    updateFields.secretFingerprint = data.value ? fingerprintSecret(data.value) : '';
  } else {
    updateFields.plainValue = data.value;
    updateFields.secretFingerprint = '';
  }

  let saved;
  let action;
  if (existing) {
    Object.assign(existing, updateFields);
    saved = await existing.save();
    action = 'ENV_CONFIG_UPDATED';
  } else {
    saved = await EnvironmentConfig.create({
      project: project._id,
      environment: data.environment,
      key,
      ...updateFields,
    });
    action = 'ENV_CONFIG_CREATED';
  }

  await logAudit({
    actor: user,
    action,
    entityType: 'EnvironmentConfig',
    entityId: saved._id,
    project: project._id,
    summary: `${action === 'ENV_CONFIG_CREATED' ? 'Added' : 'Updated'} ${data.environment} config key ${key}${isSecret ? ' (secret)' : ''}`,
    metadata: {
      environment: data.environment,
      key,
      isSecret,
      required: saved.required,
      value: isSecret ? '[MASKED]' : '[CONFIGURED]',
    },
    ipAddress,
  });

  return sanitizeConfigRecord(saved.toObject ? { ...saved.toObject(), secretFingerprint: saved.secretFingerprint } : saved);
}

export async function deleteEnvironmentConfig({ configId, project, user, ipAddress }) {
  const record = await EnvironmentConfig.findOne({ _id: configId, project: project._id });
  if (!record) {
    throw ApiError.notFound('Environment configuration entry not found');
  }
  const { key, environment, isSecret } = record;
  await EnvironmentConfig.deleteOne({ _id: record._id });

  await logAudit({
    actor: user,
    action: 'ENV_CONFIG_DELETED',
    entityType: 'EnvironmentConfig',
    entityId: configId,
    project: project._id,
    summary: `Deleted ${environment} config key ${key}`,
    metadata: { environment, key, isSecret },
    ipAddress,
  });

  return { deletedId: String(configId) };
}

/**
 * Pure comparison helper that operates on already-fetched config records
 * (with secretFingerprint kept strictly internal and never emitted).
 */
export function buildEnvironmentComparison(records) {
  const keyMap = new Map();

  for (const rec of records) {
    const key = rec.key.toUpperCase();
    if (!keyMap.has(key)) {
      keyMap.set(key, {
        key,
        isSecret: Boolean(rec.isSecret),
        required: Boolean(rec.required),
        description: rec.description || '',
        envs: {},
      });
    }
    const entry = keyMap.get(key);
    if (rec.isSecret) entry.isSecret = true;
    if (rec.required) entry.required = true;
    if (rec.description && !entry.description) entry.description = rec.description;

    const isPresent = rec.isSecret
      ? Boolean(rec.secretFingerprint)
      : rec.plainValue !== undefined && rec.plainValue !== '';

    entry.envs[rec.environment] = {
      _id: rec._id,
      exists: isPresent,
      isSecret: Boolean(rec.isSecret),
      required: Boolean(rec.required),
      plainValue: rec.isSecret ? null : rec.plainValue,
      _fp: rec.isSecret ? rec.secretFingerprint : null,
      updatedAt: rec.updatedAt,
    };
  }

  const rows = [];
  const missingByEnv = { Development: [], Staging: [], Production: [] };
  const missingRequiredByEnv = { Development: [], Staging: [], Production: [] };
  const driftingKeys = [];
  const skewKeys = []; // keys missing in at least one env

  const sortedKeys = Array.from(keyMap.keys()).sort();

  for (const key of sortedKeys) {
    const entry = keyMap.get(key);
    const values = {};
    const presentEnvs = [];
    const missingEnvs = [];

    for (const envName of ENVIRONMENTS) {
      const cell = entry.envs[envName];
      if (!cell || !cell.exists) {
        missingEnvs.push(envName);
        missingByEnv[envName].push(key);
        if (entry.required) {
          missingRequiredByEnv[envName].push(key);
        }
        values[envName] = {
          present: false,
          displayValue: 'Missing',
          isSecret: entry.isSecret,
          required: entry.required,
          status: entry.required ? 'missing_required' : 'missing_optional',
        };
      } else {
        presentEnvs.push(envName);
        values[envName] = {
          _id: cell._id,
          present: true,
          displayValue: entry.isSecret ? 'Set' : cell.plainValue,
          isSecret: entry.isSecret,
          required: entry.required,
          status: 'present',
          updatedAt: cell.updatedAt,
        };
      }
    }

    let valuesMatch = true;
    if (presentEnvs.length >= 2) {
      const baseline = entry.envs[presentEnvs[0]];
      for (let i = 1; i < presentEnvs.length; i += 1) {
        const current = entry.envs[presentEnvs[i]];
        if (entry.isSecret) {
          if (!compareFingerprints(baseline._fp, current._fp)) {
            valuesMatch = false;
            break;
          }
        } else if (String(baseline.plainValue) !== String(current.plainValue)) {
          valuesMatch = false;
          break;
        }
      }
    }

    const hasDrift = presentEnvs.length >= 2 && !valuesMatch;
    const hasMissing = missingEnvs.length > 0;

    if (hasDrift) driftingKeys.push(key);
    if (hasMissing) skewKeys.push(key);

    let comparisonStatus = 'MATCH';
    let note = entry.isSecret
      ? 'Secret is set and matches across environments'
      : 'Consistent across all environments';

    if (hasDrift && hasMissing) {
      comparisonStatus = 'DRIFT';
      note = entry.isSecret
        ? `Missing in ${missingEnvs.join(', ')} and secret values differ across present environments`
        : `Missing in ${missingEnvs.join(', ')} and values differ across present environments`;
    } else if (hasDrift) {
      comparisonStatus = 'DRIFT';
      note = entry.isSecret
        ? 'Secret values differ across environments (values hidden)'
        : 'Values differ across environments';
    } else if (hasMissing) {
      comparisonStatus = 'MISSING';
      note = `Missing in ${missingEnvs.join(', ')}`;
    } else if (presentEnvs.length === 1) {
      comparisonStatus = 'MISSING';
      note = `Only configured in ${presentEnvs[0]}`;
    }

    rows.push({
      key,
      isSecret: entry.isSecret,
      required: entry.required,
      description: entry.description,
      environments: values,
      valuesMatch,
      hasDrift,
      missingEnvironments: missingEnvs,
      comparisonStatus,
      note,
    });
  }

  const matchingKeys = rows.filter((r) => r.comparisonStatus === 'MATCH').length;

  return {
    environments: ENVIRONMENTS,
    rows,
    summary: {
      totalKeys: rows.length,
      matchingKeys,
      missingKeys: skewKeys.length,
      driftingKeys: driftingKeys.length,
      missingByEnv,
      missingRequiredByEnv,
      driftingKeyNames: driftingKeys,
      skewKeyNames: skewKeys,
      hasDrift: driftingKeys.length > 0,
      hasInconsistency: driftingKeys.length > 0 || skewKeys.length > 0,
    },
  };
}

export async function compareEnvironments(projectId) {
  const records = await EnvironmentConfig.find({ project: projectId })
    .select('+secretFingerprint')
    .lean();
  return buildEnvironmentComparison(records);
}
