import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, PlusCircle, ThumbsUp } from 'lucide-react';

const CATEGORIES = [
  'Electrical',
  'Wi-Fi / IT',
  'Plumbing',
  'Furniture',
  'Lab Equipment',
  'Other',
];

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

  const [category, setCategory] = useState(CATEGORIES[0]);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
      if (roomsRes.rooms.length > 0 && !selectedRoomId) {
        setSelectedRoomId(String(roomsRes.rooms[0].id));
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

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const isCustom = selectedRoomId === 'custom';
      const payload = {
        category,
        roomId: isCustom ? null : Number(selectedRoomId),
        location: isCustom ? customLocation : '',
        description,
      };
      const data = await apiRequest('/api/issues', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setIssues((prev) => [data.issue, ...prev]);
      setDescription('');
      setCustomLocation('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(issueId, newStatus) {
    setError('');
    try {
      const data = await apiRequest(`/api/issues/${issueId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      setIssues((prev) => prev.map((item) => (item.id === issueId ? data.issue : item)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleMeToo(issueId) {
    setError('');
    try {
      const data = await apiRequest(`/api/issues/${issueId}/support`, {
        method: 'POST',
      });
      setIssues((prev) => prev.map((item) => (item.id === issueId ? data.issue : item)));
    } catch (err) {
      setError(err.message);
    }
  }

  const matchingUnresolved =
    selectedRoomId && selectedRoomId !== 'custom'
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

      {user.role === 'student' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center gap-2 mb-4">
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">Report a Campus Issue</h3>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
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
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Room / Location
              </label>
              <select
                value={selectedRoomId}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {rooms.map((room) => (
                  <option key={room.id} value={String(room.id)}>
                    {room.name} ({room.building})
                  </option>
                ))}
                <option value="custom">Other / Custom Location</option>
              </select>
            </div>

            {selectedRoomId === 'custom' && (
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Custom Location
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
            )}

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the problem clearly..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="sm:col-span-2 flex flex-col gap-3">
              {matchingUnresolved && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs text-amber-900">
                    <strong>Similar unresolved issue exists:</strong> "{matchingUnresolved.description}" ({matchingUnresolved.supporter_count} {matchingUnresolved.supporter_count === 1 ? 'supporter' : 'supporters'})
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
              {user.role === 'admin' ? 'All Reported Campus Issues' : 'My Reported Issues'}
            </h3>
            <p className="text-xs text-slate-500">
              {user.role === 'admin'
                ? 'Update issue status as maintenance progresses.'
                : 'Track live resolution status for your reports.'}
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
                    {user.role === 'admin' && (
                      <span>Reported by {issue.reporter_name} • </span>
                    )}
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
