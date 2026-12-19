import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  listIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  deleteIncident,
} from '../services/incidentService.js';
import { getClientIp } from '../services/auditService.js';

export const getIncidents = asyncHandler(async (req, res) => {
  const { items, counts, meta } = await listIncidents({ user: req.user, query: req.query });
  return sendSuccess(res, 200, 'Incidents retrieved', { incidents: items, counts }, meta);
});

export const getIncident = asyncHandler(async (req, res) => {
  const incident = await getIncidentById({ incidentId: req.params.id, user: req.user });
  return sendSuccess(res, 200, 'Incident retrieved', { incident });
});

export const postIncident = asyncHandler(async (req, res) => {
  const incident = await createIncident({
    data: req.body,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 201, 'Incident created successfully', { incident });
});

export const patchIncident = asyncHandler(async (req, res) => {
  const incident = await updateIncident({
    incidentId: req.params.id,
    data: req.body,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, 'Incident updated successfully', { incident });
});

export const removeIncident = asyncHandler(async (req, res) => {
  const result = await deleteIncident({
    incidentId: req.params.id,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, 'Incident deleted successfully', result);
});
