

import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface IncidentEvent {
  id: string;
  type: string;
  message: string;
  timestamp: string;
}

export interface Participant {
  id: string;
  name: string;
  joinedAt: string;
  accessToken: string;
}

export interface Observation {
  id: string;
  participantId: string;
  participantName: string;
  message: string;
  location?: string;
  createdAt: string;
}

export interface Incident {
  id: string;
  title: string;
  location: string;
  description: string;
  status: 'active' | 'closed';
  joinToken: string;
  participants: Participant[];
  createdAt: string;
  updatedAt: string;
  events: IncidentEvent[];
  observations: Observation[];
}

const dataFile = process.env.INCIDENT_DATA_FILE ??
  join(process.cwd(), 'data', 'incidents.json');

export class IncidentRepository {
  private read(): Incident[] {
    try {
      return JSON.parse(readFileSync(dataFile, 'utf-8')) as Incident[];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
  }

  private write(incidents: Incident[]): void {
    mkdirSync(dirname(dataFile), { recursive: true });
    const temporaryFile = `${dataFile}.tmp`;
    writeFileSync(temporaryFile, JSON.stringify(incidents, null, 2));
    renameSync(temporaryFile, dataFile);
  }

  getAll(): Incident[] {
    return this.read().sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  getById(id: string): Incident | undefined {
    return this.read().find((incident) => incident.id === id);
  }

  create(input: {
    title: string;
    location: string;
    description: string;
  }): Incident {
    const incidents = this.read();
    const now = new Date().toISOString();

    const incident: Incident = {
      id: randomUUID(),
      title: input.title,
      location: input.location,
      description: input.description,
      status: 'active',
      joinToken: randomBytes(32).toString('hex'),
      participants: [],
      observations: [],
      createdAt: now,
      updatedAt: now,
      events: [{
        id: randomUUID(),
        type: 'INCIDENT_CREATED',
        message: `Incident "${input.title}" created`,
        timestamp: now,
      }],
    };

    incidents.push(incident);
    this.write(incidents);
    return incident;
  }

  joinByToken(token: string, name: string): {
    incident: Incident;
    participant: Participant;
  } | undefined {
    const incidents = this.read();
    const incident = incidents.find((item) => item.joinToken === token);

    if (!incident || incident.status === 'closed') return undefined;

    const now = new Date().toISOString();
    const participant: Participant = {
      id: randomUUID(),
      name,
      joinedAt: now,
      accessToken: randomBytes(32).toString('hex'),
    };

    incident.participants ??= [];
    incident.observations ??= [];
    incident.events ??= [];

    incident.participants.push(participant);
    incident.updatedAt = now;
    incident.events.push({
      id: randomUUID(),
      type: 'PARTICIPANT_JOINED',
      message: `${name} joined the incident`,
      timestamp: now,
    });

    this.write(incidents);
    return { incident, participant };
  }

  addObservation(
    incidentId: string,
    participantId: string,
    accessToken: string,
    message: string,
    location?: string
  ): Incident | undefined {
    const incidents = this.read();
    const incident = incidents.find((item) => item.id === incidentId);

    if (!incident || incident.status === 'closed') return undefined;

    const participant = incident.participants?.find(
      (item) =>
        item.id === participantId &&
        typeof item.accessToken === 'string' &&
        item.accessToken === accessToken
    );

    if (!participant) return undefined;

    const now = new Date().toISOString();

    const observation: Observation = {
      id: randomUUID(),
      participantId,
      participantName: participant.name,
      message,
      location,
      createdAt: now,
    };

    incident.observations ??= [];
    incident.events ??= [];
    incident.observations.push(observation);
    incident.updatedAt = now;

    incident.events.push({
      id: randomUUID(),
      type: 'OBSERVATION_ADDED',
      message: `${participant.name} reported: ${message}`,
      timestamp: now,
    });

    this.write(incidents);
    return incident;
  }

  close(id: string): Incident | undefined {
    const incidents = this.read();
    const incident = incidents.find((item) => item.id === id);

    if (!incident || incident.status === 'closed') return incident;

    const now = new Date().toISOString();
    incident.status = 'closed';
    incident.updatedAt = now;
    incident.events ??= [];
    incident.events.push({
      id: randomUUID(),
      type: 'INCIDENT_CLOSED',
      message: 'Incident closed',
      timestamp: now,
    });

    this.write(incidents);
    return incident;
  }
}
