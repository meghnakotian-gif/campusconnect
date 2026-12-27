import { useEffect, useState } from 'react';
import { CalendarDays, Edit3, MapPin, Megaphone, PlusCircle, Trash2, Users } from 'lucide-react';

const EVENT_CATEGORIES = ['Tech', 'Cultural', 'Workshop', 'Sports', 'Academic'];

export default function EventSphere({ user, apiRequest }) {
  const [events, setEvents] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [tab, setTab] = useState('all');

  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState('2027-01-25');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [venueChoice, setVenueChoice] = useState('');
  const [customVenue, setCustomVenue] = useState('');
  const [category, setCategory] = useState(EVENT_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [updateNote, setUpdateNote] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadEvents() {
    setLoading(true);
    setError('');
    try {
      const [evRes, rmRes] = await Promise.all([
        apiRequest('/api/events'),
        apiRequest('/api/rooms'),
      ]);
      setEvents(evRes.events);
      setRooms(rmRes.rooms);
      if (rmRes.rooms.length > 0 && !venueChoice) {
        setVenueChoice(rmRes.rooms[0].name);
      } else if (rmRes.rooms.length === 0 && !venueChoice) {
        setVenueChoice('Other');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents();
  }, []);

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setEventDate('2027-01-25');
    setStartTime('10:00');
    setEndTime('12:00');
    setVenueChoice(rooms.length > 0 ? rooms[0].name : 'Other');
    setCustomVenue('');
    setCategory(EVENT_CATEGORIES[0]);
    setDescription('');
    setUpdateNote('');
  }

  function startEdit(ev) {
    setEditingId(ev.id);
    setTitle(ev.title);
    setEventDate(ev.event_date);
    setStartTime(ev.start_time || '10:00');
    setEndTime(ev.end_time || '12:00');
    const inRooms = rooms.some((r) => r.name === ev.venue);
    if (inRooms) {
      setVenueChoice(ev.venue);
      setCustomVenue('');
    } else {
      setVenueChoice('Other');
      setCustomVenue(ev.venue);
    }
    setCategory(ev.category);
    setDescription(ev.description);
    setUpdateNote(ev.update_note || '');
  }

  async function handleSaveEvent(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const finalVenue = venueChoice === 'Other' ? customVenue.trim() : venueChoice;
    if (!finalVenue) {
      setError('Please enter a venue.');
      return;
    }
    if (startTime >= endTime) {
      setError('End time must be after start time.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        eventDate,
        startTime,
        endTime,
        venue: finalVenue,
        category,
        description: description.trim(),
        updateNote: updateNote.trim(),
      };
      if (editingId) {
        await apiRequest(`/api/events/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setSuccess('Event updated successfully!');
      } else {
        await apiRequest('/api/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSuccess('Event published successfully!');
      }
      resetForm();
      await loadEvents();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/api/events/${id}`, { method: 'DELETE' });
      setEvents((prev) => prev.filter((e) => e.id !== id));
      setSuccess('Event deleted.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleRegistration(ev) {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/api/events/${ev.id}/register`, {
        method: ev.is_registered ? 'DELETE' : 'POST',
      });
      setSuccess(
        ev.is_registered
          ? `Cancelled registration for ${ev.title}.`
          : `Registered for ${ev.title}!`
      );
      await loadEvents();
    } catch (err) {
      setError(err.message);
    }
  }

  const visibleEvents = tab === 'registered' ? events.filter((e) => e.is_registered) : events;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {user.role === 'admin' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <PlusCircle className="h-5 w-5 text-indigo-600" />
              <h3 className="text-base font-semibold text-slate-900">
                {editingId ? 'Edit Event / Post Update' : 'Create New Event'}
              </h3>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSaveEvent} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Event Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Cloud Native Bootcamp"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Start Time *</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">End Time *</label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Venue</label>
              <select
                value={venueChoice}
                onChange={(e) => setVenueChoice(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
                <option value="Other">Other</option>
              </select>
            </div>

            {venueChoice === 'Other' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Specify Venue *
                </label>
                <input
                  type="text"
                  required
                  value={customVenue}
                  onChange={(e) => setCustomVenue(e.target.value)}
                  placeholder="e.g. Main Auditorium"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Description *</label>
              <textarea
                required
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Event Update / Notice <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={updateNote}
                onChange={(e) => setUpdateNote(e.target.value)}
                placeholder="e.g. Venue shifted to Main Auditorium"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Event'}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('all')}
          className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
            tab === 'all'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          All Events ({events.length})
        </button>
        {user.role === 'student' && (
          <button
            type="button"
            onClick={() => setTab('registered')}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              tab === 'registered'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            My Registrations ({events.filter((e) => e.is_registered).length})
          </button>
        )}
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="md:col-span-2 text-sm text-slate-500 py-6 text-center">
            Loading events...
          </div>
        ) : visibleEvents.length === 0 ? (
          <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500 text-center">
            {tab === 'registered'
              ? 'You have not registered for any events yet.'
              : 'No events scheduled.'}
          </div>
        ) : (
          visibleEvents.map((ev) => (
            <div
              key={ev.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-2xs"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-violet-50 text-violet-700 px-2 py-0.5 text-xs font-semibold">
                    {ev.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Users className="h-3.5 w-3.5" />
                    {ev.registration_count} registered
                  </span>
                </div>

                <h4 className="text-base font-semibold text-slate-900">{ev.title}</h4>
                <p className="text-sm text-slate-600">{ev.description}</p>

                <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                    {ev.event_date} ({ev.start_time || '10:00'}–{ev.end_time || '12:00'})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {ev.venue}
                  </span>
                </div>

                {ev.update_note && (
                  <div className="rounded-xl bg-sky-50 border border-sky-200 p-2.5 text-xs text-sky-900 flex items-start gap-2">
                    <Megaphone className="h-3.5 w-3.5 text-sky-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Update:</strong> {ev.update_note}
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                {user.role === 'admin' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => startEdit(ev)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit / Update
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(ev.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleRegistration(ev)}
                    className={`w-full rounded-lg py-2 text-xs font-semibold transition ${
                      ev.is_registered
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    {ev.is_registered ? 'Registered (Click to Cancel)' : 'Register for Event'}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
