import { useEffect, useState } from 'react';
import { AlertTriangle, Calendar, Check, Search, Users, X } from 'lucide-react';

const FACILITIES = ['Projector', 'AC', 'Computers', 'Lab Benches', 'Whiteboard', 'Audio System'];
const FLOORS = ['First Floor', 'Second Floor', 'Third Floor'];
const PURPOSES = [
  'Club Meeting',
  'Study Group',
  'Workshop / Seminar',
  'Project Presentation',
  'Extra Class',
  'Other',
];

const AVAILABILITY_STYLES = {
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Occupied: 'bg-amber-50 text-amber-700 border-amber-200',
  Maintenance: 'bg-red-50 text-red-700 border-red-200',
};

const REQUEST_STATUS_STYLES = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
};

export default function ClassScout({ user, apiRequest }) {
  const [rooms, setRooms] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [search, setSearch] = useState('');
  const [floor, setFloor] = useState('');
  const [minCapacity, setMinCapacity] = useState('');
  const [facility, setFacility] = useState('');
  const [availability, setAvailability] = useState('');

  const [requestingRoom, setRequestingRoom] = useState(null);
  const [purposeChoice, setPurposeChoice] = useState(PURPOSES[0]);
  const [customPurpose, setCustomPurpose] = useState('');
  const [requestedDate, setRequestedDate] = useState('2026-12-28');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [submitting, setSubmitting] = useState(false);

  async function loadRooms() {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (floor) params.set('floor', floor);
    if (minCapacity) params.set('minCapacity', minCapacity);
    if (facility) params.set('facility', facility);
    if (availability) params.set('availability', availability);
    const qs = params.toString();
    const data = await apiRequest(`/api/rooms${qs ? `?${qs}` : ''}`);
    setRooms(data.rooms);
  }

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [, reqData] = await Promise.all([loadRooms(), apiRequest('/api/room-requests')]);
      setRequests(reqData.requests);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleFilterSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await loadRooms();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAvailabilityChange(roomId, newAvailability) {
    setError('');
    setSuccess('');
    try {
      const data = await apiRequest(`/api/rooms/${roomId}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ availability: newAvailability }),
      });
      setRooms((prev) => prev.map((r) => (r.id === roomId ? data.room : r)));
      setSuccess(`Updated ${data.room.name} to ${newAvailability}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRequestSubmit(e) {
    e.preventDefault();
    if (!requestingRoom) return;
    setError('');
    setSuccess('');

    const finalPurpose =
      purposeChoice === 'Other' ? customPurpose.trim() : purposeChoice;
    if (!finalPurpose) {
      setError('Please enter the purpose for requesting this room.');
      return;
    }
    if (startTime >= endTime) {
      setError('End time must be after start time.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiRequest('/api/room-requests', {
        method: 'POST',
        body: JSON.stringify({
          roomId: requestingRoom.id,
          purpose: finalPurpose,
          requestedDate,
          timeSlot: `${startTime} - ${endTime}`,
        }),
      });
      setRequests((prev) => [data.request, ...prev]);
      setSuccess(`Room request submitted for ${requestingRoom.name}.`);
      setRequestingRoom(null);
      setCustomPurpose('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestStatus(requestId, status) {
    setError('');
    setSuccess('');
    try {
      const data = await apiRequest(`/api/room-requests/${requestId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setRequests((prev) => prev.map((r) => (r.id === requestId ? data.request : r)));
      setSuccess(`Room request ${status.toLowerCase()}.`);
    } catch (err) {
      setError(err.message);
    }
  }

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

      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
        <form
          onSubmit={handleFilterSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
        >
          <div className="lg:col-span-2 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search room or building..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Floors</option>
            {FLOORS.map((fl) => (
              <option key={fl} value={fl}>
                {fl}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="1"
            value={minCapacity}
            onChange={(e) => setMinCapacity(e.target.value)}
            placeholder="Min capacity"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <select
            value={facility}
            onChange={(e) => setFacility(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Facilities</option>
            {FACILITIES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Status</option>
              <option value="Available">Available</option>
              <option value="Occupied">Occupied</option>
              <option value="Maintenance">Maintenance</option>
            </select>
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition"
            >
              Filter
            </button>
          </div>
        </form>
      </section>

      {requestingRoom && (
        <section className="bg-indigo-50/60 rounded-2xl border border-indigo-200 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Request {requestingRoom.name}
              </h3>
              <p className="text-xs text-slate-600">
                {requestingRoom.building} • {requestingRoom.floor || 'First Floor'} • Capacity{' '}
                {requestingRoom.capacity}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRequestingRoom(null)}
              className="p-1 text-slate-500 hover:text-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleRequestSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Purpose</label>
              <select
                value={purposeChoice}
                onChange={(e) => setPurposeChoice(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {PURPOSES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {purposeChoice === 'Other' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Specify Purpose *
                </label>
                <input
                  type="text"
                  required
                  value={customPurpose}
                  onChange={(e) => setCustomPurpose(e.target.value)}
                  placeholder="Enter purpose..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={requestedDate}
                onChange={(e) => setRequestedDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Start Time</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">End Time</label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                {submitting ? 'Sending...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="md:col-span-2 text-sm text-slate-500 py-6 text-center">
            Loading rooms...
          </div>
        ) : rooms.length === 0 ? (
          <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500 text-center">
            No rooms match your filters.
          </div>
        ) : (
          rooms.map((room) => (
            <div
              key={room.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-2xs"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-base font-semibold text-slate-900">{room.name}</h4>
                    <p className="text-xs text-slate-500">
                      {room.building} • {room.floor || 'First Floor'} • {room.type}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      AVAILABILITY_STYLES[room.availability] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {room.availability}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  Capacity: <span className="font-semibold">{room.capacity}</span>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {room.facilities.map((fac) => (
                    <span
                      key={fac}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
                    >
                      {fac}
                    </span>
                  ))}
                </div>

                {room.unresolved_issues_count > 0 && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-xs text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    <span>
                      {room.unresolved_issues_count} unresolved CampusFix{' '}
                      {room.unresolved_issues_count === 1 ? 'issue' : 'issues'} (
                      {room.unresolved_issue_categories.join(', ')})
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                {user.role === 'admin' ? (
                  <div className="flex items-center justify-between w-full gap-2">
                    <span className="text-xs font-medium text-slate-500">Set availability:</span>
                    <select
                      value={room.availability}
                      onChange={(e) => handleAvailabilityChange(room.id, e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Available">Available</option>
                      <option value="Occupied">Occupied</option>
                      <option value="Maintenance">Maintenance</option>
                    </select>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={room.availability !== 'Available'}
                    onClick={() => setRequestingRoom(room)}
                    className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 transition"
                  >
                    {room.availability === 'Available' ? 'Request Room' : 'Unavailable'}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">
              {user.role === 'admin' ? 'Room Booking Requests' : 'My Room Requests'}
            </h3>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {requests.length}
          </span>
        </div>

        {requests.length === 0 ? (
          <div className="text-sm text-slate-500 py-4 text-center">No room requests yet.</div>
        ) : (
          <div className="space-y-3">
            {requests.map((reqItem) => (
              <div
                key={reqItem.id}
                className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {reqItem.room_name}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        REQUEST_STATUS_STYLES[reqItem.status] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {reqItem.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600">{reqItem.purpose}</p>
                  <div className="text-xs text-slate-400">
                    {user.role === 'admin' && <span>{reqItem.student_name} • </span>}
                    {reqItem.requested_date} • {reqItem.time_slot}
                  </div>
                </div>

                {user.role === 'admin' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={reqItem.status === 'Approved'}
                      onClick={() => handleRequestStatus(reqItem.id, 'Approved')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 transition"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={reqItem.status === 'Rejected'}
                      onClick={() => handleRequestStatus(reqItem.id, 'Rejected')}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40 transition"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
