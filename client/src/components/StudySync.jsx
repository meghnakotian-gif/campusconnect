import { useEffect, useState } from 'react';
import { CalendarClock, CheckSquare, Megaphone, PlusCircle, Square, Trash2 } from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SUBJECTS = [
  'Data Structures',
  'Database Systems',
  'Operating Systems',
  'Computer Networks',
  'Linear Algebra',
  'Software Engineering',
  'Web Technologies',
  'Other',
];
const ITEM_TYPES = [
  { value: 'assignment', label: 'Assignment' },
  { value: 'exam', label: 'Exam Date' },
  { value: 'task', label: 'Study Task' },
];

export default function StudySync({ user, apiRequest }) {
  const [announcements, setAnnouncements] = useState([]);
  const [slots, setSlots] = useState([]);
  const [items, setItems] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');

  const [day, setDay] = useState(DAYS[0]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [subjectChoice, setSubjectChoice] = useState(SUBJECTS[0]);
  const [customSubject, setCustomSubject] = useState('');
  const [roomChoice, setRoomChoice] = useState('');
  const [customRoom, setCustomRoom] = useState('');

  const [itemType, setItemType] = useState('assignment');
  const [itemTitle, setItemTitle] = useState('');
  const [itemSubjectChoice, setItemSubjectChoice] = useState(SUBJECTS[0]);
  const [customItemSubject, setCustomItemSubject] = useState('');
  const [dueDate, setDueDate] = useState('2027-01-10');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [annRes, ttRes, itemsRes, rmRes] = await Promise.all([
        apiRequest('/api/announcements'),
        apiRequest('/api/studysync/timetable'),
        apiRequest('/api/studysync/items'),
        apiRequest('/api/rooms'),
      ]);
      setAnnouncements(annRes.announcements);
      setSlots(ttRes.slots);
      setItems(itemsRes.items);
      setRooms(rmRes.rooms);
      if (rmRes.rooms.length > 0 && !roomChoice) {
        setRoomChoice(rmRes.rooms[0].name);
      } else if (rmRes.rooms.length === 0 && !roomChoice) {
        setRoomChoice('Other');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handlePostAnnouncement(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const data = await apiRequest('/api/announcements', {
        method: 'POST',
        body: JSON.stringify({ title: annTitle.trim(), message: annMessage.trim() }),
      });
      setAnnouncements((prev) => [data.announcement, ...prev]);
      setAnnTitle('');
      setAnnMessage('');
      setSuccess('Announcement posted!');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteAnnouncement(id) {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/api/announcements/${id}`, { method: 'DELETE' });
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      setSuccess('Announcement deleted.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddSlot(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    const finalSubject = subjectChoice === 'Other' ? customSubject.trim() : subjectChoice;
    const finalRoom = roomChoice === 'Other' ? customRoom.trim() : roomChoice;

    if (!finalSubject) {
      setError('Please enter a subject.');
      return;
    }
    if (startTime >= endTime) {
      setError('End time must be after start time.');
      return;
    }

    try {
      const data = await apiRequest('/api/studysync/timetable', {
        method: 'POST',
        body: JSON.stringify({ day, startTime, endTime, subject: finalSubject, room: finalRoom }),
      });
      setSlots((prev) => [...prev, data.slot]);
      setCustomSubject('');
      setCustomRoom('');
      setSuccess('Class added to your timetable!');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteSlot(id) {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/api/studysync/timetable/${id}`, { method: 'DELETE' });
      setSlots((prev) => prev.filter((s) => s.id !== id));
      setSuccess('Timetable class removed.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddItem(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    const finalSubject =
      itemSubjectChoice === 'Other' ? customItemSubject.trim() : itemSubjectChoice;

    try {
      const data = await apiRequest('/api/studysync/items', {
        method: 'POST',
        body: JSON.stringify({
          itemType,
          title: itemTitle.trim(),
          subject: finalSubject,
          dueDate,
        }),
      });
      setItems((prev) => [data.item, ...prev]);
      setItemTitle('');
      setCustomItemSubject('');
      setSuccess('Study item added!');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleItem(item) {
    setError('');
    try {
      const data = await apiRequest(`/api/studysync/items/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !item.completed }),
      });
      setItems((prev) => prev.map((i) => (i.id === item.id ? data.item : i)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteItem(id) {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/api/studysync/items/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.id !== id));
      setSuccess('Study item removed.');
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

      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900">Academic Announcements</h3>
        </div>

        {user.role === 'admin' && (
          <form onSubmit={handlePostAnnouncement} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement title"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Message *</label>
              <input
                type="text"
                required
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                placeholder="Announcement message..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition"
              >
                Post Announcement
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="text-sm text-slate-500">Loading announcements...</div>
        ) : announcements.length === 0 ? (
          <div className="text-sm text-slate-500">No announcements yet.</div>
        ) : (
          <div className="space-y-2.5">
            {announcements.map((ann) => (
              <div
                key={ann.id}
                className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-start justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">{ann.title}</div>
                  <p className="text-sm text-slate-600 mt-0.5">{ann.message}</p>
                  <div className="text-xs text-slate-400 mt-1">
                    Posted by {ann.admin_name} • {new Date(ann.created_at).toLocaleDateString()}
                  </div>
                </div>
                {user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => handleDeleteAnnouncement(ann.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {user.role !== 'admin' && (
      <>
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-indigo-600" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">My Private Timetable</h3>
            <p className="text-xs text-slate-500">Visible only to your account</p>
          </div>
        </div>

        <form onSubmit={handleAddSlot} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Day</label>
            <select
              value={day}
              onChange={(e) => setDay(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Start Time</label>
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">End Time</label>
            <input
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
            <select
              value={subjectChoice}
              onChange={(e) => setSubjectChoice(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Room</label>
            <select
              value={roomChoice}
              onChange={(e) => setRoomChoice(e.target.value)}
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

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition"
            >
              Add Class
            </button>
          </div>

          {subjectChoice === 'Other' && (
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Specify Subject *
              </label>
              <input
                type="text"
                required
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                placeholder="Enter subject name..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          {roomChoice === 'Other' && (
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Specify Room <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={customRoom}
                onChange={(e) => setCustomRoom(e.target.value)}
                placeholder="Enter room..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
        </form>

        {slots.length === 0 ? (
          <div className="text-sm text-slate-500 py-3">No timetable entries yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {slots.map((slot) => (
              <div key={slot.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="rounded-md bg-indigo-50 text-indigo-700 px-2 py-0.5 text-xs font-semibold">
                    {slot.day}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {slot.start_time} - {slot.end_time}
                  </span>
                  <span className="font-semibold text-slate-900">{slot.subject}</span>
                  {slot.room && <span className="text-xs text-slate-500">({slot.room})</span>}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSlot(slot.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2">
          <PlusCircle className="h-5 w-5 text-indigo-600" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Assignments, Exam Dates & Study Tasks
            </h3>
            <p className="text-xs text-slate-500">Private checklist visible only to you</p>
          </div>
        </div>

        <form onSubmit={handleAddItem} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
            <select
              value={itemType}
              onChange={(e) => setItemType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {ITEM_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              placeholder="e.g. Graph Traversal Lab Report"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
            <select
              value={itemSubjectChoice}
              onChange={(e) => setItemSubjectChoice(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition"
              >
                Add
              </button>
            </div>
          </div>

          {itemSubjectChoice === 'Other' && (
            <div className="sm:col-span-2 lg:col-span-5">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Specify Subject *
              </label>
              <input
                type="text"
                required
                value={customItemSubject}
                onChange={(e) => setCustomItemSubject(e.target.value)}
                placeholder="Enter subject name..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
        </form>

        {items.length === 0 ? (
          <div className="text-sm text-slate-500 py-3">No study items yet.</div>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleItem(item)}
                    className="text-indigo-600 shrink-0"
                  >
                    {item.completed ? (
                      <CheckSquare className="h-5 w-5" />
                    ) : (
                      <Square className="h-5 w-5 text-slate-400" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                        {item.item_type}
                      </span>
                      <span
                        className={`text-sm font-medium ${
                          item.completed ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      {item.subject && <span>{item.subject} • </span>}
                      {item.due_date && <span>Due: {item.due_date}</span>}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteItem(item.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
      </>
      )}
    </div>
  );
}
