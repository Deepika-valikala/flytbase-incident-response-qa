import { BugController } from './bug-switches.js';
import { Router } from 'express';
import { IncidentRepository } from './incident.repository.js';

function publicIncident(incident: ReturnType<IncidentRepository['getById']>) {
  if (!incident) return undefined;

  const { joinToken, participants, ...safeIncident } = incident;

  return {
    ...safeIncident,
    participants: (participants ?? []).map(
      ({ accessToken, ...participant }) => participant
    ),
  };
}

export function incidentRouter(
  repository: IncidentRepository,
  bugs: BugController
): Router {
  const router = Router();

  // List incidents without exposing secret tokens
  router.get('/', (_req, res) => {
    const incidents = repository.getAll().map(
      (incident) => publicIncident(incident)
    );
    res.json({ incidents });
  });

  // Create incident: return the join token only in this response
  router.post('/', (req, res) => {
    const { title, location, description } = req.body ?? {};

    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Incident title is required' });
    }

    if (typeof location !== 'string' || !location.trim()) {
      return res.status(400).json({ error: 'Incident location is required' });
    }

    if (description !== undefined && typeof description !== 'string') {
      return res.status(400).json({ error: 'Description must be a string' });
    }

    const incident = repository.create({
      title: title.trim(),
      location: location.trim(),
      description: description?.trim() ?? '',
    });

    return res.status(201).json({
      incident: {
        ...publicIncident(incident),
        joinToken: incident.joinToken,
      },
    });
  });

  // Join using the incident share token
  router.post('/join', (req, res) => {
    const { token, name } = req.body ?? {};

    if (typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({ error: 'Join token is required' });
    }

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Participant name is required' });
    }

    if (name.trim().length > 60) {
      return res.status(400).json({
        error: 'Participant name must be 60 characters or fewer',
      });
    }

   let result = repository.joinByToken(token.trim(), name.trim());

if (result && bugs.isEnabled('duplicate-join')) {
  result = repository.joinByToken(token.trim(), name.trim());
}

    if (!result) {
      return res.status(404).json({
        error: 'Invalid join link or incident is closed',
      });
    }

    return res.status(200).json({
      incident: publicIncident(result.incident),
      participant: result.participant,
    });
  });

  // Submit observation with participant access token
  router.post('/:id/observations', (req, res) => {
    const { participantId, accessToken, message, location } = req.body ?? {};

    if (typeof participantId !== 'string' || !participantId.trim()) {
      return res.status(400).json({ error: 'Participant ID is required' });
    }

    if (typeof accessToken !== 'string' || !accessToken.trim()) {
      return res.status(401).json({ error: 'Participant access token is required' });
    }

    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Observation message is required' });
    }

    if (message.trim().length > 500) {
      return res.status(400).json({
        error: 'Observation must be 500 characters or fewer',
      });
    }

    if (location !== undefined && typeof location !== 'string') {
      return res.status(400).json({ error: 'Location must be a string' });
    }

    const incident = repository.getById(req.params.id);

    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    if (incident.status === 'closed') {
      return res.status(409).json({ error: 'Incident is closed' });
    }

    if (bugs.isEnabled('observation-sync')) {
  return res.status(201).json({
    observation: {
      id: 'injected-unsaved-observation',
      participantId,
      message: message.trim(),
      location,
      createdAt: new Date().toISOString(),
    },
  });
}

const updatedIncident = repository.addObservation(
  req.params.id,
  participantId.trim(),
  accessToken.trim(),
  message.trim(),
  location?.trim()
);

    if (!updatedIncident) {
      return res.status(403).json({
        error: 'Invalid participant credentials',
      });
    }

    return res.status(201).json({
      observation: updatedIncident.observations[
        updatedIncident.observations.length - 1
      ],
    });
  });

  // Get incident details without exposing secret tokens
  router.get('/:id', (req, res) => {
    const incident = repository.getById(req.params.id);

    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    return res.json({ incident: publicIncident(incident) });
  });

  // Close incident
  router.post('/:id/close', (req, res) => {
    const incident = repository.getById(req.params.id);

    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    if (incident.status === 'closed') {
      return res.status(409).json({ error: 'Incident is already closed' });
    }

    if (bugs.isEnabled('close-incident')) {
  return res.json({
    incident: publicIncident(incident),
  });
}

return res.json({
  incident: publicIncident(repository.close(req.params.id)),
});
  });

  return router;
}
