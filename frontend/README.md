# Dean of Students Impact Dashboard - Front End

Plain HTML, CSS, and JavaScript. Charts use Chart.js (loaded from a CDN). All numbers are **sample data**.

## Run it
1. Open the `frontend/` folder in VS Code and install the **Live Server** extension, then click "Go Live".
   (Or run `python -m http.server` in this folder and open http://localhost:8000.)
2. Open `login.html` first. Sample sign-ins (any password works, see "Sign-in (mock)" below): `amorgan` (Administrator), `jrivera` (Unit Staff), `lchen` (inactive account).
3. Double-clicking a page will NOT work: the browser blocks loading the JSON files. The page shows a message explaining this.

## Folder layout
| Path | Purpose |
|---|---|
| `login.html` | Login page (S1) |
| `index.html` | Overview page (S2) |
| `css/styles.css` | Layout and both themes (edit the variables at the top to change colors) |
| `js/shell.js` | Shared by every page after login: theme, session, role-based sidebar, Log out, 30-minute timeout |
| `js/login.js` | Login page: field checks and the mock sign-in |
| `js/common.js` | Helpers shared by the data pages: number formatting, small-count hiding, dropdown and table helpers, theme colors, chart drawing |
| `engagement.html`, `js/engagement.js` | Engagement & Belonging page (S4, Administrators only): one card per program, the "2 or more programs" card, and a monthly line chart with a Program filter |
| `upload.html`, `js/upload.js` | Upload Data page (S5, Unit Staff only): choose a source and CSV file, validation report, Confirm upload |
| `history.html`, `js/history.js` | Upload History page (S6): a unit's uploads, newest first; Unit Staff can remove their own unit's uploads |
| `admin.html`, `js/admin.js` | Administration page (S7, Administrators only): Users, Units, Data sources, and the Activity log |
| `unit.html`, `js/unit.js` | Unit page (S3): key numbers, visits by month, students by population, CSV export |
| `js/app.js` | Overview page: loads the data, draws the table and charts, handles the dropdowns |
| `data/sample-data.json` | Fake aggregated numbers (no student-level records) |
| `data/sample-users.json` | Fake accounts for the mock sign-in |
| `data/sample-upload-rules.json` | Placeholder upload rules: size limit, earliest date, required columns, and each unit's approved data sources |
| `data/sample-upload-history.json` | Sample past uploads for the Upload History page |
| `data/sample-admin.json` | Sample unit list and sample Activity log entries for the Administration page |
| `tools/make_sample_data.py` | Regenerates the sample data: `python tools/make_sample_data.py` |

## What is on the Overview page
Key numbers, a unit table, participation by population (with the overall rate shown under it), Retriever Essentials unique vs. repeat students by month, unit share, and students served by unit across semesters.
The sample data is built so the numbers agree with each other (for example, undergraduate + graduate participants equal the unique students reached).

## Unit page (S3)
Open it from the sidebar (Unit pages for Administrators, or your unit's name for Unit Staff) or by selecting a unit's name in the Overview table. Pick a semester, a From and To month, and a source. Unit Staff only ever see their own unit; Administrators get a Unit dropdown.
- Unique and repeat students come from the data for the exact month range and are never added up (BR-21). Visits and the unit's activity count can be added, so they are.
- A student count below 10 shows as "<10" with no percent (BR-22); the table and the CSV file use the same text, so a hidden count never reaches a file.
- Export > Download page opens the browser's print window; choose "Save as PDF".

## Engagement & Belonging page (S4)
Administrators only. Pick a semester, a From and To month, and a program. The Program filter changes only the chart; all four cards stay visible. Student counts come from the data for the exact month range and are never added up (BR-21). Counts below 10 show as "<10" on the cards and in the CSV, and months below 10 are left out of the chart (BR-22). The "2 or more programs" number is invented sample data (the SRS has no requirement for it yet).

## Upload Data page (S5)
Unit Staff only. Pick one of your unit's data sources, add the file, and select Validate file. The right card shows how many rows were accepted and rejected, and why each rejected row was rejected (row number, column, reason). Nothing is saved until Confirm upload.
- Files must have `student_key` and `student_level` columns, and a date column (the source's date column, with dates as MM/DD/YYYY). If the file has no date column, type one survey date instead. These column names are placeholders in `data/sample-upload-rules.json`.
- A file with a column of names, UMBC IDs, or emails (found by the column heading, or an email-shaped value in any cell) is rejected as a whole.
- Only CSV files can be read in this version. XLS and XLSX files are accepted by the rules but show a message asking for a CSV (reading Excel needs a library).
- There is no server, so Confirm upload stores only a record of the upload (date, file, source, uploader, counts) in this browser (`localStorage`, key `dashboard-uploads`). The file's rows are not stored. A real server must repeat every check.

## Upload History page (S6)
Unit Staff see their own unit's uploads; Administrators get a Unit dropdown and see any unit, read-only (no Action column). The Source dropdown narrows the list. Remove (Unit Staff only, active uploads of their own unit) opens a confirmation first; afterwards the row shows "Removed MM/DD by name" and the record stays.
- Sample uploads come from `data/sample-upload-history.json`. Uploads you confirm on the Upload Data page and removals are kept in this browser (`localStorage`: `dashboard-uploads` and `dashboard-upload-removals`). Clear them in the browser's site data to start over.
- Removing an upload does not change the dashboard numbers yet (they are sample data); a server must take the upload's rows out of the figures (SRS 4.1.16, BR-16).

## Administration page (S7)
Administrators only. Four tabs: **Users** (search, add, edit, deactivate), **Units** (add, rename), **Data sources** (add, edit, choose accepted file types), and **Activity log** (read-only, newest first). Fields are checked on leaving them and on Save; Save stays disabled until the form is valid.
- Starting lists come from `data/sample-users.json`, `data/sample-admin.json` (units, sample activity), and `data/sample-upload-rules.json` (sources). Every change is kept in this browser (`localStorage`: `dashboard-admin-data` and `dashboard-activity`). Clear them in the browser's site data to start over.
- Deactivating a user asks for confirmation first. You cannot deactivate your own account or change your own role (added so no one locks themselves out).
- Every save writes an activity entry (SRS 7.2.2). Uploads (S5), upload removals (S6), and CSV downloads (S3, S4) write entries too. Export access summary and Export activity log download CSV files.
- Other pages use these changes: sign-in reads the saved users, Upload Data and Upload History read the saved sources, and Upload Data only accepts the file types a source allows. Not carried over: unit renames and new units do not change the dashboard numbers or the Overview/Unit pages (those come from the sample data). A new data source gets placeholder required columns (`student_key`, `student_level`) and date column (`visit_date`).
- A real server must check the Administrator role on every request, validate again, and write the activity log itself.

## Sign-in (mock)
There is no backend yet, so sign-in is a stand-in. `login.js` accepts any non-empty password for a known, active username in `data/sample-users.json`. The signed-in user is kept in the browser tab's `sessionStorage` so the screens can be built and shown. Real sign-in, sessions, and role checks must be done by the server (SRS 7.1.1, 7.1.2); hiding a page in the sidebar is not security.
- Administrators see: Overview, Unit pages, Engagement & Belonging, Upload History, Administration.
- Unit Staff see: their unit's page, Upload Data, Upload History.
- Pages that are not built yet are greyed out in the sidebar (`isBuilt: false` in `js/shell.js`). Set it to `true` when a page ships.
- Opening a page your role cannot open shows "Access denied". After 30 minutes without a click or key press, the next action returns to the login page.

## Themes
Click the sidebar button (above Log out) to switch between `umbc` (black/gold, light content) and `rt` (dark slate like UMBC RT). The choice is remembered in the browser.

## Connecting real data later
Only `DATA_URL` and `loadData()` in `js/app.js` should need to change (for example, to a Python API endpoint). Keep the JSON shape the same, or update the render functions to match.

## Code conventions
- Every function has a header comment: `Name / Desc / Precondition / Postcondition`, plus step-by-step comments inside.
- 4-space indent, braces on every `if`/`for`, blank line after `{` and before `}` in function bodies.
- `if/else` instead of the ternary operator; no `break`/`continue` (use flag variables in loops).
- Plain `for` / `for...in` loops instead of `forEach`/`map`/`find`/`reduce`. The only array method used is `sort`, with a named comparison function.
- Callbacks and event handlers are named functions (`handleSemesterChange`, `sortByPercentDescending`), not inline anonymous functions.
- A function that returns a value stores it in a named variable first, then returns that variable.
- Page elements are looked up once in `cacheElements()` and reused; page text is set with `textContent` (never `innerHTML`).
- Naming: JavaScript `camelCase` functions/variables and `UPPER_SNAKE_CASE` constants; CSS/HTML `kebab-case` class and id names; Python `snake_case` functions/variables and `UPPER_SNAKE_CASE` constants.
- Commit small and often, on your own branch; open a pull request into `main`.

## Placeholders to replace
- The seven unit names (the real list is unconfirmed).
- Enrollment and population sizes (invented).
- All counts (invented).
