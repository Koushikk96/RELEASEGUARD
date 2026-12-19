import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  listDeployments,
  getDeploymentById,
  createDeployment,
  transitionDeployment,
  updateDeploymentMetadata,
  appendDeploymentLog,
  deleteDeployment,
} from '../services/deploymentService.js';
import { getClientIp } from '../services/auditService.js';

export const getDeployments = asyncHandler(async (req, res) => {
  const { items, meta } = await listDeployments({ user: req.user, query: req.query });
  return sendSuccess(res, 200, 'Deployments retrieved', { deployments: items }, meta);
});

export const getDeployment = asyncHandler(async (req, res) => {
  const deployment = await getDeploymentById({ deploymentId: req.params.id, user: req.user });
  return sendSuccess(res, 200, 'Deployment retrieved', { deployment });
});

export const postDeployment = asyncHandler(async (req, res) => {
  const deployment = await createDeployment({
    data: req.body,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 201, 'Deployment created successfully', { deployment });
});

export const postTransitionDeployment = asyncHandler(async (req, res) => {
  const deployment = await transitionDeployment({
    deploymentId: req.params.id,
    data: req.body,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, `Deployment transitioned to ${deployment.status}`, { deployment });
});

export const patchDeployment = asyncHandler(async (req, res) => {
  const deployment = await updateDeploymentMetadata({
    deploymentId: req.params.id,
    data: req.body,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, 'Deployment updated', { deployment });
});

export const postDeploymentLog = asyncHandler(async (req, res) => {
  const entry = await appendDeploymentLog({
    deploymentId: req.params.id,
    data: req.body,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 201, 'Log entry appended', { entry });
});

export const removeDeployment = asyncHandler(async (req, res) => {
  const result = await deleteDeployment({
    deploymentId: req.params.id,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, 'Deployment deleted', result);
});
