
import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';

interface IncidentEvent {
  id: string;
  type: string;
  message: string;
  timestamp: string;
}

interface Participant {
  id: string;
  name: string;
  joinedAt: string;
  accessToken: string;
}

interface Observation {
  id: string;
  participantName: string;
  message: string;
  location?: string;
  createdAt: string;
}

interface Incident {
  id: string;
  title: string;
  location: string;
  description?: string;
  status: 'active' | 'closed';
  joinToken?: string;
  participants: Participant[];
  observations: Observation[];
  events: IncidentEvent[];
  createdAt: string;
}

export function IncidentPanel() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [selected, setSelected] = useState<Incident | null>(null);
const [myAccessToken, setMyAccessToken] = useState('');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');

  const [joinToken, setJoinToken] = useState('');
  const [participantName, setParticipantName] = useState('');

  const [message, setMessage] = useState('');
  const [observationLocation, setObservationLocation] = useState('');
  const [myParticipantId, setMyParticipantId] = useState('');

  const [shareToken, setShareToken] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  async function loadIncidents() {
    try {
      const result = await apiFetch<{ incidents: Incident[] }>('/api/incidents');
      setIncidents(result.incidents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load incidents');
    }
  }

  async function loadIncident(id: string) {
    const result = await apiFetch<{ incident: Incident }>(`/api/incidents/${id}`);
    setSelected(result.incident);
    return result.incident;
  }

  useEffect(() => {
    void loadIncidents();
  }, []);

  async function createIncident(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);

    try {
      const result = await apiFetch<{ incident: Incident }>('/api/incidents', {
        method: 'POST',
        body: { title, location, description },
      });

      setShareToken(result.incident.joinToken ?? '');
      setTitle('');
      setLocation('');
      setDescription('');
      setNotice('Incident created successfully.');
      await loadIncidents();
      await loadIncident(result.incident.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create incident');
    } finally {
      setLoading(false);
    }
  }

  async function joinIncident(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);

    try {
      const result = await apiFetch<{
        incident: Incident;
        participant: Participant;
      }>('/api/incidents/join', {
        method: 'POST',
        body: { token: joinToken, name: participantName },
      });

      setMyParticipantId(result.participant.id);
      setMyAccessToken(result.participant.accessToken);
      setSelected(result.incident);
      setJoinToken('');
      setParticipantName('');
      setNotice(`Joined ${result.incident.title} successfully.`);
      await loadIncidents();
      await loadIncident(result.incident.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join incident');
    } finally {
      setLoading(false);
    }
  }

  async function addObservation(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !myParticipantId) {
      setError('Join this incident before submitting an observation.');
      return;
    }

    setError('');
    setNotice('');

    try {
      await apiFetch(`/api/incidents/${selected.id}/observations`, {
        method: 'POST',
        body: {
  participantId: myParticipantId,
  accessToken: myAccessToken,
  message,
  location: observationLocation || undefined,
},
      });

      setMessage('');
      setObservationLocation('');
      setNotice('Observation submitted.');
      await loadIncident(selected.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit observation');
    }
  }

  async function closeIncident() {
    if (!selected || !window.confirm('Close this incident?')) return;

    setError('');
    setNotice('');

    try {
      await apiFetch(`/api/incidents/${selected.id}/close`, { method: 'POST' });
      setNotice('Incident closed.');
      await loadIncidents();
      await loadIncident(selected.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not close incident');
    }
  }

  return (
    <section className="panel incident-panel">
      <div className="panel-title">
        <h2>Incident Management</h2>
        <button className="btn btn-small" onClick={() => void loadIncidents()}>
          Refresh
        </button>
      </div>

      {error && <p className="incident-error">{error}</p>}
      {notice && <p className="incident-notice">{notice}</p>}

      <form onSubmit={createIncident} className="incident-form">
        <h3>Create incident</h3>
        <input
          required
          placeholder="Incident title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          required
          placeholder="Incident location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        />
        <textarea
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
        />
        <button className="btn btn-primary" disabled={loading}>
          Create incident
        </button>
      </form>

      {shareToken && (
        <div className="incident-share">
          <strong>Share this join token with participants:</strong>
          <code>{shareToken}</code>
          <button
            className="btn btn-small"
            type="button"
            onClick={() => void navigator.clipboard.writeText(shareToken)}
          >
            Copy token
          </button>
        </div>
      )}

      <form onSubmit={joinIncident} className="incident-form">
        <h3>Join an incident</h3>
        <input
          required
          placeholder="Incident join token"
          value={joinToken}
          onChange={(e) => setJoinToken(e.target.value)}
        />
        <input
          required
          maxLength={60}
          placeholder="Your name"
          value={participantName}
          onChange={(e) => setParticipantName(e.target.value)}
        />
        <button className="btn" disabled={loading}>
          Join incident
        </button>
      </form>

      <div className="incident-list">
        <h3>Incidents</h3>
        {incidents.length === 0 && <p className="muted">No incidents yet.</p>}
        {incidents.map((incident) => (
          <button
            type="button"
            key={incident.id}
            className={`incident-row ${selected?.id === incident.id ? 'selected' : ''}`}
            onClick={() => {
              setMyParticipantId('');
              setShareToken('');
              void loadIncident(incident.id).catch((err) =>
                setError(err instanceof Error ? err.message : 'Could not load incident'),
              );
            }}
          >
            <span>
              <strong>{incident.title}</strong>
              <small>{incident.location}</small>
            </span>
            <span className={`pill pill-${incident.status}`}>
              {incident.status}
            </span>
          </button>
        ))}
      </div>

      {selected && (
        <div className="incident-details">
          <div className="panel-title">
            <h3>{selected.title}</h3>
            <span className={`pill pill-${selected.status}`}>{selected.status}</span>
          </div>

          <p className="muted">{selected.location}</p>
          {selected.description && <p>{selected.description}</p>}

          <h3>Participants ({selected.participants?.length ?? 0})</h3>
          {selected.participants?.length ? (
            <ul>
              {selected.participants.map((person) => (
                <li key={person.id}>{person.name}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">No participants have joined.</p>
          )}

          <h3>Submit observation</h3>
          <form onSubmit={addObservation} className="incident-form">
            <input
              required
              placeholder="What did you observe?"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <input
              placeholder="Location / area (optional)"
              value={observationLocation}
              onChange={(e) => setObservationLocation(e.target.value)}
            />
            <button
              className="btn btn-primary"
              disabled={selected.status !== 'active' || !myParticipantId}
            >
              Submit observation
            </button>
            {!myParticipantId && (
              <small className="muted">Join using the token before submitting observations.</small>
            )}
          </form>

          <h3>Observations</h3>
          {selected.observations?.length ? (
            selected.observations.map((item) => (
              <div className="incident-entry" key={item.id}>
                <strong>{item.participantName}</strong>
                <p>{item.message}</p>
                {item.location && <small>{item.location}</small>}
                <small>{new Date(item.createdAt).toLocaleString()}</small>
              </div>
            ))
          ) : (
            <p className="muted">No observations yet.</p>
          )}

          <h3>Incident timeline</h3>
          {selected.events?.map((event) => (
            <div className="incident-entry" key={event.id}>
              <strong>{event.type.replaceAll('_', ' ')}</strong>
              <p>{event.message}</p>
              <small>{new Date(event.timestamp).toLocaleString()}</small>
            </div>
          ))}

          {selected.status === 'active' && (
            <button className="btn btn-danger" onClick={() => void closeIncident()}>
              Close incident
            </button>
          )}
        </div>
      )}
    </section>
  );
}
