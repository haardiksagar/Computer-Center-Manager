# Computer Center Manager

A desktop-ready student, course, and monthly fee management application built with **Java 21 + Spring Boot 3.4.3 (Maven)**, **Next.js 15 + TypeScript**, and an **embedded H2 file database** (with optional **MySQL** profile).

## Features
- **Student & Multi-Course Management**: Store student details (Name, Father's Name, DOB, Phone, Address, Profile Photo, Monthly Fee, Joined Date, Course Expiration Date) and enroll a student in multiple courses with separate dashboard entries.
- **Course Enrollment & Rename/Delete**: Track enrolled vs. completed students per course, rename courses atomically, and prevent deleting courses with enrolled students.
- **Monthly Fee Tracking**: Month-by-month `Paid` / `Unpaid` status with join-date isolation, confirmation dialogs, and automatic `Enrolled` -> `Completed` transition on course expiration.
- **Student Profile & Printing**: Dedicated `/profile?id=...` page showing unique Student ID (`CC-0001`), profile photo, combined multi-course payment history, and print options (**Print Profile**, **Print Payment History**, **Print Full Sheet**).
- **Zero-Setup Distribution**: Can be packaged with `jpackage` into a standalone Windows app (`ComputerCenterManager.exe`) with bundled Java 21 runtime and embedded H2 database (`./data/computercenter.mv.db`).

## Quick Start (Try It Out with `.exe`)
No coding or database setup needed—download **`ComputerCenterManager.zip`** from the [GitHub Releases](https://github.com/haardiksagar/Computer-Center-Manager/releases) page, unzip it to a writable folder (like `Desktop` or `Documents`), and double-click **`ComputerCenterManager.exe`**. It starts the app with the embedded H2 database and opens `http://localhost:9090` automatically in your browser.

## Running in Development
### Backend (Java 21)
```powershell
.\mvnw.cmd spring-boot:run
```
*(Add `--spring.profiles.active=mysql` to use MySQL instead of embedded H2.)*

### Frontend (Next.js TypeScript)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.
