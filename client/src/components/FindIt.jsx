import { useEffect, useState } from 'react';
import { ImagePlus, MapPin, PlusCircle, Search, Sparkles, Trash2 } from 'lucide-react';

const CATEGORIES = ['Electronics', 'ID / Cards', 'Books / Notes', 'Keys', 'Accessories', 'Other'];
const LOCATION_AREAS = [
  'First Floor',
  'Second Floor',
  'Third Floor',
  'Library',
  'Cafeteria',
  'Security Desk',
  'Other',
];

const STATUS_STYLES = {
  Open: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Claimed: 'bg-sky-50 text-sky-700 border-sky-200',
  Closed: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function FindIt({ user, apiRequest }) {
  const [items, setItems] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const [type, setType] = useState('lost');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [locationArea, setLocationArea] = useState(LOCATION_AREAS[0]);
  const [roomName, setRoomName] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const floorRooms = rooms.filter((r) => r.floor === locationArea);

  async function loadItems() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (filterType) params.set('type', filterType);
      if (filterCategory) params.set('category', filterCategory);
      if (filterStatus) params.set('status', filterStatus);
      const qs = params.toString();
      const [itemsRes, roomsRes] = await Promise.all([
        apiRequest(`/api/findit${qs ? `?${qs}` : ''}`),
        apiRequest('/api/rooms'),
      ]);
      setItems(itemsRes.items);
      setRooms(roomsRes.rooms);
      const firstFloor = roomsRes.rooms.filter((r) => r.floor === LOCATION_AREAS[0]);
      if (firstFloor.length > 0 && !roomName) {
        setRoomName(firstFloor[0].name);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadItems();
  }, []);

  function handleAreaChange(area) {
    setLocationArea(area);
    const matching = rooms.filter((r) => r.floor === area);
    setRoomName(matching.length > 0 ? matching[0].name : '');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    let finalLocation = locationArea;
    if (floorRooms.length > 0 && roomName) {
      finalLocation = roomName === 'Other' ? customLocation.trim() : roomName;
    } else if (locationArea === 'Other') {
      finalLocation = customLocation.trim();
    }

    if (!finalLocation) {
      setError('Please enter the location.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('type', type);
      formData.append('category', category);
      formData.append('title', title.trim());
      formData.append('location', finalLocation);
      formData.append('description', description.trim());
      if (photo) formData.append('photo', photo);

      await apiRequest('/api/findit', {
        method: 'POST',
        body: formData,
      });
      setTitle('');
      setCustomLocation('');
      setDescription('');
      setPhoto(null);
      setSuccess('Item posted successfully!');
      await loadItems();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(id, status) {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/api/findit/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setSuccess(`Post marked as ${status}.`);
      await loadItems();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/api/findit/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((item) => item.id !== id));
      setSuccess('Post deleted.');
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

      {user.role !== 'admin' && (
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
        <div className="flex items-center gap-2 mb-4">
          <PlusCircle className="h-5 w-5 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900">Post Lost or Found Item</h3>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Post Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="lost">Lost Item</option>
              <option value="found">Found Item</option>
            </select>
          </div>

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
            <label className="block text-sm font-medium text-slate-700 mb-1">Item Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Blue HP Laptop Charger"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Floor / Area</label>
            <select
              value={locationArea}
              onChange={(e) => handleAreaChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {LOCATION_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          {floorRooms.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Room</label>
              <select
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {floorRooms.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
                <option value="Other">Other</option>
              </select>
            </div>
          )}

          {(locationArea === 'Other' || (floorRooms.length > 0 && roomName === 'Other')) && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Specify Location *
              </label>
              <input
                type="text"
                required
                value={customLocation}
                onChange={(e) => setCustomLocation(e.target.value)}
                placeholder="e.g. Corridor near Room 102"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
              placeholder="Color, brand, or identifying details..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
              <ImagePlus className="h-4 w-4 text-slate-500" />
              <span>{photo ? photo.name : 'Optional Photo (PNG/JPG)'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {submitting ? 'Posting...' : 'Submit Post'}
            </button>
          </div>
        </form>
      </section>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadItems();
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <div className="lg:col-span-2 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items or locations..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">All Types</option>
            <option value="lost">Lost</option>
            <option value="found">Found</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">All Status</option>
              <option value="Open">Open</option>
              <option value="Claimed">Claimed</option>
              <option value="Closed">Closed</option>
            </select>
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition"
            >
              Filter
            </button>
          </div>
        </form>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="md:col-span-2 text-sm text-slate-500 py-6 text-center">
            Loading posts...
          </div>
        ) : items.length === 0 ? (
          <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500 text-center">
            No lost or found posts match your filter.
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-2xs"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-bold uppercase ${
                        item.type === 'lost'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {item.type}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {item.category}
                    </span>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      STATUS_STYLES[item.status] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                <h4 className="text-base font-semibold text-slate-900">{item.title}</h4>
                <p className="text-sm text-slate-600">{item.description}</p>

                {item.photo_url && (
                  <img
                    src={`${item.photo_url}?token=${encodeURIComponent(localStorage.getItem('cc_token') || '')}`}
                    alt={item.title}
                    className="w-full h-40 object-cover rounded-xl border border-slate-200"
                  />
                )}

                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>{item.location}</span>
                  <span>• Posted by {item.poster_name}</span>
                </div>

                {item.possible_matches?.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                      <Sparkles className="h-3.5 w-3.5" />
                      Possible {item.type === 'lost' ? 'Found' : 'Lost'} Matches ({item.category})
                    </div>
                    {item.possible_matches.map((m) => (
                      <div key={m.id} className="text-xs text-amber-900">
                        • <span className="font-medium">{m.title}</span> at {m.location}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {user.role === 'admin' && (
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <select
                    value={item.status}
                    onChange={(e) => handleStatusChange(item.id, e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium bg-white"
                  >
                    <option value="Open">Open</option>
                    <option value="Claimed">Claimed</option>
                    <option value="Closed">Closed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
