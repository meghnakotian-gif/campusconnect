import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, PlusCircle, ThumbsUp } from 'lucide-react';

const CATEGORY_PROBLEMS = {
  Electrical: [
    'Fan not working',
    'Light not working',
    'Switch or socket damaged',
    'Projector not powering on',
    'Other',
  ],
  'Wi-Fi / IT': [
    'No Wi-Fi signal',
    'Slow internet speed',
    'Projector HDMI / display issue',
    'System not booting',
    'Other',
  ],
  Plumbing: [
    'Leaking tap',
    'Blocked sink / drain',
    'Water cooler not working',
    'Restroom flush issue',
    'Other',
  ],
  Furniture: [
    'Broken chair / desk',
    'Damaged door / lock',
    'Whiteboard / podium damaged',
    'Window latch broken',
    'Other',
  ],
  'Lab Equipment': [
    'Oscilloscope / meter faulty',
    'Workstation hardware issue',
    'Power supply bench faulty',
    'Safety equipment missing',
    'Other',
  ],
  Other: ['Other'],
};

const CATEGORIES = Object.keys(CATEGORY_PROBLEMS);
const FLOORS = ['First Floor', 'Second Floor', 'Third Floor'];

const STATUS_STYLES = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'In Progress': 'bg-sky-50 text-sky-700 border-sky-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const PRIORITY_STYLES = {
  High: 'bg-red-50 text-red-700 border-red-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function CampusFix({ user, apiRequest }) {
  const [issues, setIssues] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [category, setCategory] = useState(CATEGORIES[0]);
  const [floor, setFloor] = useState(FLOORS[0]);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [problem, setProblem] = useState(CATEGORY_PROBLEMS[CATEGORIES[0]][0]);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const floorRooms = rooms.filter((r) => r.floor === floor);
  const problemOptions = CATEGORY_PROBLEMS[category] || ['Other'];
  const needsCustomDescription = problem === 'Other' || category === 'Other';

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [issuesRes, roomsRes] = await Promise.all([
        apiRequest('/api/issues'),
        apiRequest('/api/rooms'),
      ]);
      setIssues(issuesRes.issues);
      setRooms(roomsRes.rooms);
      const firstFloorRooms = roomsRes.rooms.filter((r) => r.floor === FLOORS[0]);
      if (firstFloorRooms.length > 0) {
        setSelectedRoomId(String(firstFloorRooms[0].id));
      } else if (roomsRes.rooms.length > 0) {
        setFloor(roomsRes.rooms[0].floor || FLOORS[0]);
        setSelectedRoomId(String(roomsRes.rooms[0].id));
      } else {
        setFloor('custom');
        setSelectedRoomId('custom');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function handleCategoryChange(nextCat) {
    setCategory(nextCat);
    const opts = CATEGORY_PROBLEMS[nextCat] || ['Other'];
    setProblem(opts[0]);
  }

  function handleFloorChange(nextFloor) {
    setFloor(nextFloor);
    if (nextFloor === 'custom') {
      setSelectedRoomId('custom');
      return;
    }
    const matching = rooms.filter((r) => r.floor === nextFloor);
    setSelectedRoomId(matching.length > 0 ? String(matching[0].id) : 'custom');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (floor === 'custom' && !customLocation.trim()) {
      setError('Please enter the custom location.');
      return;
    }
    if (needsCustomDescription && !description.trim()) {
      setError('Please describe the problem.');
      return;
    }

    const finalDescription = needsCustomDescription
      ? description.trim()
      : description.trim()
        ? `${problem}: ${description.trim()}`
        : problem;

    setSubmitting(true);
    try {
      const isCustom = floor === 'custom' || selectedRoomId === 'custom';
      const payload = {
        category,
        roomId: isCustom ? null : Number(selectedRoomId),
        location: isCustom ? customLocation.trim() : '',
        description: finalDescription,
      };
      const data = await apiRequest('/api/issues', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setIssues((prev) => [data.issue, ...prev]);
      setDescription('');
      setCustomLocation('');
      setSuccess('Issue reported successfully! You can track its status below.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(issueId, newStatus) {
    setError('');
    setSuccess('');
    try {
      const data = await apiRequest(`/api/issues/${issueId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      setIssues((prev) => prev.map((item) => (item.id === issueId ? data.issue : item)));
      setSuccess(`Issue status updated to ${newStatus}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleMeToo(issueId) {
    setError('');
    setSuccess('');
    try {
      const data = await apiRequest(`/api/issues/${issueId}/support`, {
        method: 'POST',
      });
      setIssues((prev) => prev.map((item) => (item.id === issueId ? data.issue : item)));
      setSuccess('Support recorded! Issue priority has been updated.');
    } catch (err) {
      setError(err.message);
    }
  }

  const matchingUnresolved =
    floor !== 'custom' && selectedRoomId && selectedRoomId !== 'custom'
      ? issues.find(
          (i) =>
            i.room_id === Number(selectedRoomId) &&
            i.category === category &&
            i.status !== 'Resolved'
        )
      : null;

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

      {user.role === 'student' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center gap-2 mb-4">
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">Report a Campus Issue</h3>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">1. Category</label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">2. Floor</label>
              <select
                value={floor}
                onChange={(e) => handleFloorChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {FLOORS.map((fl) => (
                  <option key={fl} value={fl}>
                    {fl}
                  </option>
                ))}
                <option value="custom">Other / Custom Location</option>
              </select>
            </div>

            {floor === 'custom' ? (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  3. Custom Location *
                </label>
                <input
                  type="text"
                  required
                  value={customLocation}
                  onChange={(e) => setCustomLocation(e.target.value)}
                  placeholder="e.g. Library 2nd Floor Study Area"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">3. Room</label>
                <select
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {floorRooms.map((room) => (
                    <option key={room.id} value={String(room.id)}>
                      {room.name} ({room.building})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">4. Problem</label>
              <select
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {problemOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Details{' '}
                <span className="text-slate-400 font-normal">
                  {needsCustomDescription ? '(required)' : '(optional)'}
                </span>
              </label>
              <textarea
                required={needsCustomDescription}
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  needsCustomDescription
                    ? 'Please describe the issue...'
                    : 'Optional extra details (bench number, severity, etc.)...'
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="sm:col-span-2 flex flex-col gap-3">
              {matchingUnresolved && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs text-amber-900">
                    <strong>Similar unresolved issue exists:</strong> "{matchingUnresolved.description}" (
                    {matchingUnresolved.supporter_count}{' '}
                    {matchingUnresolved.supporter_count === 1 ? 'supporter' : 'supporters'})
                  </div>
                  <button
                    type="button"
                    disabled={matchingUnresolved.has_supported}
                    onClick={() => handleMeToo(matchingUnresolved.id)}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 transition"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    {matchingUnresolved.has_supported ? 'Supported' : 'Me Too'}
                  </button>
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || Boolean(matchingUnresolved)}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
                >
                  {submitting ? 'Submitting...' : 'Submit Issue'}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {user.role === 'admin' ? 'All Reported Campus Issues' : 'Campus Issues'}
            </h3>
            <p className="text-xs text-slate-500">
              {user.role === 'admin'
                ? 'Update issue status as maintenance progresses.'
                : 'Track resolution status or support existing issues with "Me Too".'}
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {issues.length} {issues.length === 1 ? 'issue' : 'issues'}
          </span>
        </div>

        {loading ? (
          <div className="text-sm text-slate-500 py-6 text-center">Loading issues...</div>
        ) : issues.length === 0 ? (
          <div className="text-sm text-slate-500 py-6 text-center">No issues reported yet.</div>
        ) : (
          <div className="space-y-3">
            {issues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {issue.category}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{issue.location}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        STATUS_STYLES[issue.status] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {issue.status === 'Resolved' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : issue.status === 'In Progress' ? (
                        <Clock className="h-3 w-3" />
                      ) : (
                        <AlertCircle className="h-3 w-3" />
                      )}
                      {issue.status}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                        PRIORITY_STYLES[issue.priority] || 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {issue.priority} Priority ({issue.supporter_count || 1})
                    </span>
                  </div>
                  <p className="text-sm text-slate-600">{issue.description}</p>
                  <div className="text-xs text-slate-400">
                    {user.role === 'admin' && <span>Reported by {issue.reporter_name} • </span>}
                    {new Date(issue.created_at).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {user.role === 'student' && issue.status !== 'Resolved' && (
                    <button
                      type="button"
                      disabled={issue.has_supported}
                      onClick={() => handleMeToo(issue.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      {issue.has_supported ? 'Supported' : 'Me Too'}
                    </button>
                  )}

                  {user.role === 'admin' && (
                    <div>
                      <label className="sr-only">Issue status</label>
                      <select
                        value={issue.status}
                        onChange={(e) => handleStatusChange(issue.id, e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
