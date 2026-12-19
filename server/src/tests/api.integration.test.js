import { describe, it, expect } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../app.js';
import { AuditLog } from '../models/AuditLog.js';

const app = createApp();

async function registerAccount({ name, email, password = 'Password123', role }) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password, ...(role ? { role } : {}) });
  return res;
}

describe('RELEASEGUARD REST API Integration Suite', () => {
  it('responds with ok status on GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  describe('Authentication, Authorization & Validation', () => {
    it('registers first user as Admin, rejects duplicates, never leaks passwordHash', async () => {
      const first = await registerAccount({ name: 'Admin User', email: 'admin@test.dev' });
      expect(first.status).toBe(201);
      expect(first.body.data.user.role).toBe('Admin');
      expect(first.body.data.user.passwordHash).toBeUndefined();
      expect(first.headers['set-cookie']).toBeDefined();

      const dup = await registerAccount({ name: 'Dup User', email: 'admin@test.dev' });
      expect(dup.status).toBe(409);

      const dev = await registerAccount({ name: 'Dev User', email: 'dev@test.dev', role: 'Developer' });
      expect(dev.status).toBe(201);
      expect(dev.body.data.user.role).toBe('Developer');

      const viewer = await registerAccount({ name: 'Viewer User', email: 'viewer@test.dev', role: 'Viewer' });
      expect(viewer.status).toBe(201);
      expect(viewer.body.data.user.role).toBe('Viewer');
    });

    it('rejects self-escalation to Admin and weak passwords', async () => {
      await registerAccount({ name: 'First Admin', email: 'first@test.dev' });
      const badRole = await request(app).post('/api/auth/register').send({
        name: 'Sneaky',
        email: 'sneaky@test.dev',
        password: 'Password123',
        role: 'Admin',
      });
      expect(badRole.status).toBe(400);

      const weak = await request(app).post('/api/auth/register').send({
        name: 'Weak Pass',
        email: 'weak@test.dev',
        password: 'short',
      });
      expect(weak.status).toBe(400);
    });

    it('handles login, invalid credentials, missing/expired tokens, and /me', async () => {
      await registerAccount({ name: 'Test User', email: 'user@test.dev' });

      const badLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'user@test.dev', password: 'WrongPassword1' });
      expect(badLogin.status).toBe(401);

      const okLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'user@test.dev', password: 'Password123' });
      expect(okLogin.status).toBe(200);
      expect(okLogin.body.data.user.passwordHash).toBeUndefined();
      const token = okLogin.body.data.token;

      const noAuth = await request(app).get('/api/auth/me');
      expect(noAuth.status).toBe(401);

      const expired = jwt.sign({ sub: okLogin.body.data.user._id, tv: 0 }, process.env.JWT_SECRET, {
        expiresIn: -10,
      });
      const expiredRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expired}`);
      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body.code).toBe('TOKEN_EXPIRED');

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.data.user.email).toBe('user@test.dev');
    });

    it('enforces RBAC and cross-user project isolation', async () => {
      await registerAccount({ name: 'Admin', email: 'a@test.dev' });
      const devA = await registerAccount({ name: 'Dev A', email: 'deva@test.dev', role: 'Developer' });
      const devB = await registerAccount({ name: 'Dev B', email: 'devb@test.dev', role: 'Developer' });
      const viewer = await registerAccount({ name: 'Viewer', email: 'view@test.dev', role: 'Viewer' });

      const tokenA = devA.body.data.token;
      const tokenB = devB.body.data.token;
      const viewerToken = viewer.body.data.token;

      // Viewer cannot create project
      const viewerCreate = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({ name: 'Blocked Project' });
      expect(viewerCreate.status).toBe(403);

      // Developer cannot access admin-only user list
      const devUsers = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(devUsers.status).toBe(403);

      // Dev A creates project
      const createRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Dev A Private Service', techStack: ['Node.js'] });
      expect(createRes.status).toBe(201);
      const projectId = createRes.body.data.project._id;

      // Dev B cannot read, update, or delete Dev A's project
      expect(
        (await request(app).get(`/api/projects/${projectId}`).set('Authorization', `Bearer ${tokenB}`)).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .patch(`/api/projects/${projectId}`)
            .set('Authorization', `Bearer ${tokenB}`)
            .send({ name: 'Hijacked' })
        ).status
      ).toBe(403);
      expect(
        (await request(app).delete(`/api/projects/${projectId}`).set('Authorization', `Bearer ${tokenB}`)).status
      ).toBe(403);
    });
  });

  describe('Full Workflow: Projects, Deployments, Risk, Envs, Incidents, Rollbacks, Audit & Dashboard', () => {
    it('executes complete end-to-end reliability workflow', async () => {
      const reg = await registerAccount({ name: 'Lead SRE', email: 'sre@test.dev' });
      const token = reg.body.data.token;
      const auth = (req) => req.set('Authorization', `Bearer ${token}`);

      // Invalid ObjectId validation
      expect((await auth(request(app).get('/api/projects/not-an-id'))).status).toBe(400);

      // 1. Project CRUD
      const pCreate = await auth(request(app).post('/api/projects')).send({
        name: 'Checkout Core',
        description: 'Order checkout backend',
        repositoryUrl: 'https://github.com/acme/checkout-core',
        techStack: ['Node.js', 'MongoDB'],
      });
      expect(pCreate.status).toBe(201);
      const projectId = pCreate.body.data.project._id;

      const pUpdate = await auth(request(app).patch(`/api/projects/${projectId}`)).send({
        status: 'Active',
        description: 'Updated description',
      });
      expect(pUpdate.status).toBe(200);
      expect(pUpdate.body.data.project.description).toBe('Updated description');

      // 2. Environment configs & secret masking
      const secretRaw = 'ULTRA_SECRET_PROD_TOKEN_987654';
      const e1 = await auth(request(app).put('/api/environments')).send({
        projectId,
        environment: 'Development',
        key: 'API_SECRET',
        value: secretRaw,
        isSecret: true,
        required: true,
      });
      expect(e1.status).toBe(200);
      expect(JSON.stringify(e1.body)).not.toContain(secretRaw);

      await auth(request(app).put('/api/environments')).send({
        projectId,
        environment: 'Staging',
        key: 'API_SECRET',
        value: secretRaw,
        isSecret: true,
        required: true,
      });
      // Missing in Production (required -> +20)
      await auth(request(app).put('/api/environments')).send({
        projectId,
        environment: 'Development',
        key: 'FEATURE_FLAG',
        value: 'Enabled',
        isSecret: false,
        required: false,
      });
      await auth(request(app).put('/api/environments')).send({
        projectId,
        environment: 'Production',
        key: 'FEATURE_FLAG',
        value: 'Disabled',
        isSecret: false,
        required: false,
      });

      const compareRes = await auth(request(app).get(`/api/environments/compare?projectId=${projectId}`));
      expect(compareRes.status).toBe(200);
      expect(JSON.stringify(compareRes.body)).not.toContain(secretRaw);
      expect(compareRes.body.data.comparison.summary.missingRequiredByEnv.Production).toContain('API_SECRET');
      expect(compareRes.body.data.comparison.summary.driftingKeyNames).toContain('FEATURE_FLAG');

      // 3. Deployment v1.0.0: full valid lifecycle to Production
      const d1Create = await auth(request(app).post('/api/deployments')).send({
        projectId,
        version: 'v1.0.0',
        branch: 'main',
        commitHash: 'abc1234',
        environment: 'Production',
        hasRollbackPlan: true,
        testResults: { passed: 100, failed: 0, skipped: 0 },
      });
      expect(d1Create.status).toBe(201);
      expect(d1Create.body.data.deployment.status).toBe('Pending');
      const d1Id = d1Create.body.data.deployment._id;

      // Reject skipping Pending -> Production
      const skip = await auth(request(app).post(`/api/deployments/${d1Id}/transition`)).send({
        targetStatus: 'Production',
      });
      expect(skip.status).toBe(409);

      // Walk valid stages
      for (const stage of ['Building', 'Testing', 'Staging', 'Production']) {
        const step = await auth(request(app).post(`/api/deployments/${d1Id}/transition`)).send({
          targetStatus: stage,
        });
        expect(step.status).toBe(200);
        expect(step.body.data.deployment.status).toBe(stage);
      }
      // Terminal state rejects further transitions
      const back = await auth(request(app).post(`/api/deployments/${d1Id}/transition`)).send({
        targetStatus: 'Pending',
      });
      expect(back.status).toBe(409);

      // 4. Deployment v1.1.0: failing tests + no rollback plan + missing env + drift
      const d2Create = await auth(request(app).post('/api/deployments')).send({
        projectId,
        version: 'v1.1.0',
        branch: 'release/1.1',
        commitHash: 'def5678',
        environment: 'Production',
        hasRollbackPlan: false,
        testResults: { passed: 90, failed: 5, skipped: 0 },
      });
      const d2Id = d2Create.body.data.deployment._id;
      // 25 (failed tests) + 20 (missing API_SECRET in Prod) + 15 (no rollback) + 15 (drift) = 75
      expect(d2Create.body.data.deployment.risk.score).toBe(75);
      expect(d2Create.body.data.deployment.risk.classification).toBe('CRITICAL');

      // 5. Critical incident pushes score to 100
      const incCreate = await auth(request(app).post('/api/incidents')).send({
        title: 'Checkout payment timeout',
        severity: 'Critical',
        projectId,
        deploymentId: d2Id,
      });
      expect(incCreate.status).toBe(201);
      const incId = incCreate.body.data.incident._id;

      const riskWithIncident = await auth(request(app).get(`/api/risk/deployments/${d2Id}`));
      expect(riskWithIncident.body.data.risk.score).toBe(100);

      // Resolve incident -> risk returns to 75
      const incResolve = await auth(request(app).patch(`/api/incidents/${incId}`)).send({
        status: 'Resolved',
        resolutionNotes: 'Connection pool resized',
      });
      expect(incResolve.status).toBe(200);
      expect(incResolve.body.data.incident.resolvedAt).toBeTruthy();

      const riskAfterResolve = await auth(request(app).get(`/api/risk/deployments/${d2Id}`));
      expect(riskAfterResolve.body.data.risk.score).toBe(75);

      // 6. Rollback simulation preview & execution
      const previewRes = await auth(
        request(app).get(`/api/rollbacks/preview?projectId=${projectId}&deploymentId=${d2Id}`)
      );
      expect(previewRes.status).toBe(200);
      expect(previewRes.body.data.preview.isSimulation).toBe(true);
      expect(previewRes.body.data.preview.targetDeployment.version).toBe('v1.0.0');

      const simRes = await auth(request(app).post('/api/rollbacks/simulate')).send({
        projectId,
        deploymentId: d2Id,
        reason: 'Dry-run verification for failing RC',
      });
      expect(simRes.status).toBe(201);
      expect(simRes.body.data.simulation.isSimulation).toBe(true);
      expect(simRes.body.data.simulation.fromVersion).toBe('v1.1.0');
      expect(simRes.body.data.simulation.targetVersion).toBe('v1.0.0');

      // When no other Production target exists (d1 has no prior Prod target), return 409
      const noTarget = await auth(request(app).post('/api/rollbacks/simulate')).send({
        projectId,
        deploymentId: d1Id,
        reason: 'Attempt without prior baseline',
      });
      expect(noTarget.status).toBe(409);

      // 7. Dashboard metrics derived from real DB
      const dashRes = await auth(request(app).get('/api/dashboard/summary?range=30d'));
      expect(dashRes.status).toBe(200);
      expect(dashRes.body.data.metrics.totalProjects).toBe(1);
      expect(dashRes.body.data.metrics.totalDeployments).toBe(2);
      expect(dashRes.body.data.metrics.successfulDeployments).toBe(1);
      expect(dashRes.body.data.metrics.failedDeployments).toBe(0);
      expect(dashRes.body.data.metrics.activeIncidents).toBe(0);
      expect(dashRes.body.data.metrics.deploymentSuccessRate).toBe(100);

      // 8. Audit logs recorded & contain zero secret leaks
      const auditRes = await auth(request(app).get('/api/audit-logs?limit=50'));
      expect(auditRes.status).toBe(200);
      const actions = auditRes.body.data.logs.map((l) => l.action);
      expect(actions).toContain('PROJECT_CREATED');
      expect(actions).toContain('DEPLOYMENT_CREATED');
      expect(actions).toContain('DEPLOYMENT_TRANSITIONED');
      expect(actions).toContain('ENV_CONFIG_CREATED');
      expect(actions).toContain('INCIDENT_CREATED');
      expect(actions).toContain('INCIDENT_RESOLVED');
      expect(actions).toContain('ROLLBACK_SIMULATED');

      const allRawAudits = JSON.stringify(await AuditLog.find().lean());
      expect(allRawAudits).not.toContain(secretRaw);
      expect(allRawAudits).not.toContain('Password123');

      // 9. Delete project cascades cleanly
      const delRes = await auth(request(app).delete(`/api/projects/${projectId}`));
      expect(delRes.status).toBe(200);
      const afterDash = await auth(request(app).get('/api/dashboard/summary'));
      expect(afterDash.body.data.metrics.totalProjects).toBe(0);
      expect(afterDash.body.data.metrics.totalDeployments).toBe(0);
    });

    it('enforces Failed transition rules, cross-project incident rejection, password revocation, and last-Admin guard', async () => {
      const admin = await registerAccount({ name: 'Solo Admin', email: 'solo@test.dev' });
      const adminToken = admin.body.data.token;
      const adminId = admin.body.data.user._id;
      const authAdmin = (req) => req.set('Authorization', `Bearer ${adminToken}`);

      // Last active Admin cannot be demoted or deactivated
      const demoteLast = await authAdmin(request(app).patch(`/api/users/${adminId}/role`)).send({
        role: 'Developer',
      });
      expect(demoteLast.status).toBe(409);
      expect(demoteLast.body.code).toBe('LAST_ADMIN_PROTECTED');

      const deactivateLast = await authAdmin(request(app).patch(`/api/users/${adminId}/status`)).send({
        isActive: false,
      });
      expect(deactivateLast.status).toBe(400);

      // Two separate projects
      const pA = await authAdmin(request(app).post('/api/projects')).send({ name: 'Service Alpha' });
      const pB = await authAdmin(request(app).post('/api/projects')).send({ name: 'Service Beta' });
      const idA = pA.body.data.project._id;
      const idB = pB.body.data.project._id;

      // Validation errors: invalid commit hash & invalid env key
      const badCommit = await authAdmin(request(app).post('/api/deployments')).send({
        projectId: idA,
        version: 'v0.1.0',
        branch: 'main',
        commitHash: 'not-hex!',
        environment: 'Staging',
      });
      expect(badCommit.status).toBe(400);

      const badEnvKey = await authAdmin(request(app).put('/api/environments')).send({
        projectId: idA,
        environment: 'Staging',
        key: '123-bad key',
        value: 'val',
      });
      expect(badEnvKey.status).toBe(400);

      // Valid deployment on Service Alpha -> Testing -> Failed -> reject resurrection
      const depA = await authAdmin(request(app).post('/api/deployments')).send({
        projectId: idA,
        version: 'v0.2.0',
        branch: 'main',
        commitHash: '1234abcd',
        environment: 'Staging',
      });
      const depAId = depA.body.data.deployment._id;

      await authAdmin(request(app).post(`/api/deployments/${depAId}/transition`)).send({ targetStatus: 'Building' });
      await authAdmin(request(app).post(`/api/deployments/${depAId}/transition`)).send({ targetStatus: 'Testing' });
      const failed = await authAdmin(request(app).post(`/api/deployments/${depAId}/transition`)).send({
        targetStatus: 'Failed',
        note: 'Unit suite timed out',
      });
      expect(failed.status).toBe(200);
      expect(failed.body.data.deployment.status).toBe('Failed');
      expect(failed.body.data.deployment.completedAt).toBeTruthy();

      const resurrect = await authAdmin(request(app).post(`/api/deployments/${depAId}/transition`)).send({
        targetStatus: 'Staging',
      });
      expect(resurrect.status).toBe(409);

      // Reject linking incident on Service Beta to Service Alpha's deployment
      const wrongLink = await authAdmin(request(app).post('/api/incidents')).send({
        title: 'Cross-project deployment mismatch',
        severity: 'High',
        projectId: idB,
        deploymentId: depAId,
      });
      expect(wrongLink.status).toBe(400);

      // Append structured log line
      const logRes = await authAdmin(request(app).post(`/api/deployments/${depAId}/logs`)).send({
        level: 'warn',
        stage: 'Testing',
        message: 'Retried flaky assertion once before failure',
      });
      expect(logRes.status).toBe(201);

      // Secret-safe GET /api/environments list endpoint
      const rawSecret = 'DO_NOT_EXPOSE_ME_XYZ_999';
      await authAdmin(request(app).put('/api/environments')).send({
        projectId: idA,
        environment: 'Staging',
        key: 'WEBHOOK_SECRET',
        value: rawSecret,
        isSecret: true,
        required: true,
      });
      const listEnvs = await authAdmin(request(app).get(`/api/environments?projectId=${idA}`));
      expect(listEnvs.status).toBe(200);
      expect(JSON.stringify(listEnvs.body)).not.toContain(rawSecret);
      expect(listEnvs.body.data.configs[0].displayValue).toBe('••••••••');
      expect(listEnvs.body.data.configs[0].secretFingerprint).toBeUndefined();

      // Change password revokes old token
      const pwdChange = await authAdmin(request(app).post('/api/auth/change-password')).send({
        currentPassword: 'Password123',
        newPassword: 'NewPassword456',
      });
      expect(pwdChange.status).toBe(200);
      const oldTokenCheck = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(oldTokenCheck.status).toBe(401);
      expect(oldTokenCheck.body.code).toBe('TOKEN_REVOKED');

      const newTokenCheck = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${pwdChange.body.data.token}`);
      expect(newTokenCheck.status).toBe(200);

      // Logout clears auth cookie
      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${pwdChange.body.data.token}`);
      expect(logoutRes.status).toBe(200);

      // Bad query actorId doesn't crash audit endpoint
      const badAudit = await request(app)
        .get('/api/audit-logs?actorId=not-an-objectid')
        .set('Authorization', `Bearer ${pwdChange.body.data.token}`);
      expect(badAudit.status).toBe(200);
    });

    it('blocks Viewer across all write endpoints', async () => {
      const admin = await registerAccount({ name: 'Boss', email: 'boss@test.dev' });
      const viewer = await registerAccount({ name: 'Observer', email: 'obs@test.dev', role: 'Viewer' });
      const viewerToken = viewer.body.data.token;

      const proj = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${admin.body.data.token}`)
        .send({ name: 'Shared Service' });
      const pid = proj.body.data.project._id;

      // Grant Viewer read access via membership
      await request(app)
        .post(`/api/projects/${pid}/members`)
        .set('Authorization', `Bearer ${admin.body.data.token}`)
        .send({ email: 'obs@test.dev' });

      const vAuth = (req) => req.set('Authorization', `Bearer ${viewerToken}`);
      // Can read project
      expect((await vAuth(request(app).get(`/api/projects/${pid}`))).status).toBe(200);
      // Cannot mutate anything
      expect((await vAuth(request(app).patch(`/api/projects/${pid}`)).send({ name: 'Nope' })).status).toBe(403);
      expect(
        (
          await vAuth(request(app).post('/api/deployments')).send({
            projectId: pid,
            version: 'v1.0.0',
            branch: 'main',
            commitHash: 'abc1234',
            environment: 'Production',
          })
        ).status
      ).toBe(403);
      expect(
        (
          await vAuth(request(app).put('/api/environments')).send({
            projectId: pid,
            environment: 'Production',
            key: 'TEST_VAR',
            value: '1',
          })
        ).status
      ).toBe(403);
      expect(
        (
          await vAuth(request(app).post('/api/incidents')).send({
            title: 'Blocked Incident',
            projectId: pid,
            severity: 'Low',
          })
        ).status
      ).toBe(403);
    });
  });
});
