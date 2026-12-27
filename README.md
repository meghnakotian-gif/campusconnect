# CampusConnect – Smart College Student Portal

## Abstract
CampusConnect is a full-stack college management and student assistance web application that unifies campus issue reporting, classroom and lab discovery, lost-and-found tracking, event management, and personal academic planning in a single role-based portal. Built with React, Express, and SQLite, it connects modules through shared campus data and rule-based smart features without requiring external paid APIs.

## Problem Statement
College students and administrators often rely on disconnected spreadsheets, notice boards, and chat groups for everyday campus tasks—reporting broken lab equipment, finding an empty classroom, checking lost-and-found desks, tracking club events, and organizing class schedules. This fragmentation causes duplicate maintenance complaints, wasted free periods between classes, and missed campus updates.

## Features
- **Authentication & Multi-College Access**:
  - Student registration and login with `bcryptjs` password hashing, JWT authentication, and `last_login` tracking.
  - Supports three colleges: **Srinivas Institute of Technology**, **Sahyadri College of Engineering and Management**, and **St Joseph Engineering College**.
  - Students without an assigned college must select one on first login (locked once chosen).
  - Server-side role (`student` / `admin`) and `college_id` isolation enforced on all reads, writes, ID lookups, and uploaded files.
  - Admin **Students** page listing only their college's logged-in students (name, email, student ID, last login).
  - Responsive dashboard with a collapsible sidebar for all five modules.
- **CampusFix (Issue Reporting)**:
  - Students report facility/equipment issues by category, shared room or custom location, and description, and track status (`Pending`, `In Progress`, `Resolved`).
  - Admins view all issues and update resolution status.
- **ClassScout (Classroom & Lab Availability)**:
  - Students search and filter rooms/labs by name/building, minimum capacity, facilities, and availability, and submit room booking requests.
  - Admins update room availability (`Available`, `Occupied`, `Maintenance`) and approve or reject booking requests.
- **FindIt (Lost & Found)**:
  - Students and admins post lost or found items with category, description, location, and optional photo upload (stored in `/server/uploads`).
  - Search and filter by type, category, and status, with automatic category-based match suggestions.
  - Admins update post status (`Open`, `Claimed`, `Closed`) and delete posts.
- **EventSphere (Event Management)**:
  - Students browse campus events, view date/time/venue and admin updates, and register or cancel registration.
  - Admins create, edit, and delete events and post update notices.
- **StudySync (Academic Planning)**:
  - Private per-user weekly timetable, assignments, exam dates, and study task checklist (visible only to the logged-in user).
  - Admins post and manage academic announcements visible to all users.

## Unique Features (Rule-Based)
1. **Free Period Assistant**: Automatically detects gaps between a student's timetable classes for the current day and suggests available rooms, pending assignments, and overlapping campus events in that time window.
2. **CampusFix "Me Too" Deduplication & Priority**: Prevents duplicate reports for the same unresolved room and category by offering a one-per-student **"Me Too"** button; higher supporter counts automatically raise issue priority (`Low` → `Medium` → `High`).
3. **ClassScout Room Warnings**: Displays live warning badges on rooms and labs in ClassScout that currently have unresolved CampusFix issues.
4. **Shared Campus Room Directory**: CampusFix, ClassScout, and the Free Period Assistant all read from the same SQLite `rooms` table.

## Tech Stack
- **Frontend**: React 19, Vite, Tailwind CSS v4, Lucide Icons (`/client`)
- **Backend**: Node.js, Express, `bcryptjs`, `jsonwebtoken`, `multer` (`/server`)
- **Database**: SQLite via `better-sqlite3` (`server/campusconnect.db`)
- **Dev Runner**: `concurrently` (single root command to start client and server)

## Database Tables
1. `colleges` — Supported colleges (`id`, `name`, `code`).
2. `users` — Registered students and admins (`id`, `name`, `email`, `password_hash`, `role`, `student_id`, `college_id`, `last_login`, `created_at`).
3. `rooms` — Shared rooms and labs (`id`, `college_id`, `name`, `building`, `type`, `capacity`, `facilities`, `availability`).
4. `campusfix_issues` — Reported issues (`id`, `user_id`, `college_id`, `category`, `room_id`, `location`, `description`, `status`, `created_at`).
5. `campusfix_supporters` — One-per-user "Me Too" votes (`id`, `issue_id`, `user_id`, `created_at`).
6. `room_requests` — ClassScout booking requests (`id`, `room_id`, `user_id`, `college_id`, `purpose`, `requested_date`, `time_slot`, `status`, `created_at`).
7. `findit_items` — Lost & found posts (`id`, `user_id`, `college_id`, `type`, `category`, `title`, `description`, `location`, `photo_url`, `status`, `created_at`).
8. `events` — Campus events (`id`, `college_id`, `title`, `description`, `event_date`, `start_time`, `end_time`, `venue`, `category`, `update_note`, `created_at`).
9. `event_registrations` — Student event RSVPs (`id`, `event_id`, `user_id`, `created_at`).
10. `studysync_timetable` — Private per-user class slots (`id`, `user_id`, `day`, `start_time`, `end_time`, `subject`, `room`).
11. `studysync_items` — Private per-user assignments, exam dates, and study tasks (`id`, `user_id`, `item_type`, `title`, `subject`, `due_date`, `completed`, `created_at`).
12. `academic_announcements` — Admin-posted academic notices (`id`, `admin_id`, `college_id`, `title`, `message`, `created_at`).

## How to Install and Run from a Fresh Clone
```bash
npm install
npm --prefix server install
npm --prefix client install
npm run dev
```
Open `http://localhost:5173` in your browser. Sample data and demo accounts are seeded automatically on first run.

## Demo Logins
- **Demo Student (Srinivas)**: `student@campus.edu` / `Student@123`
- **Srinivas Admin**: `admin@srinivas.demo` / `Admin@123`
- **Sahyadri Admin**: `admin@sahyadri.demo` / `Admin@123`
- **St Joseph Admin**: `admin@stjoseph.demo` / `Admin@123`

## Future Scope
- Email or push notifications for issue resolution, room approval, and event updates.
- QR code check-in passes for EventSphere registrations.
- Automated conflict detection for overlapping ClassScout room bookings.
- Analytics dashboard for admins showing recurring maintenance hotspots and room utilization.
