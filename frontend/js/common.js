// Dean of Students Impact Dashboard - shared helpers
// Used by the pages that show data: number formatting, dropdown and table helpers, loading a JSON
// file, the theme's chart colors, chart drawing, month names, and CSV file helpers. Load this file
// after js/shell.js and before the page's own script.

// ===== Constants =====

const PERCENT_DECIMALS = 1;
const SERIES_COLOR_COUNT = 7;
const LINE_TENSION = 0.25;
const POINT_STYLES = ["circle", "rect", "triangle", "rectRot", "star", "cross", "crossRot"];
const POINT_RADIUS = 5;
const CSV_MIME_TYPE = "text/csv;charset=utf-8;";
const CSV_LINE_BREAK = "\r\n";
const CSV_FORMULA_STARTS = "=+-@\t\r";
const UPLOADS_STORAGE_KEY = "dashboard-uploads";
const REMOVALS_STORAGE_KEY = "dashboard-upload-removals";
const ADMIN_STORAGE_KEY = "dashboard-admin-data";
const ACTIVITY_STORAGE_KEY = "dashboard-activity";

// Counts below this limit are hidden to protect privacy (SRS 4.3.10, BR-22). The limit is
// a team proposal that stakeholders have not confirmed.
const SMALL_COUNT_LIMIT = 10;
const SMALL_COUNT_TEXT = "<10";
const SMALL_PERCENT_TEXT = "\u2014";

// ===== State shared by the helpers =====

// Every chart that is on the page, by key, so a redraw can destroy the old one first
const chartStore = {};

// ===== Formatting =====

// Name: formatNumber
// Desc: Formats a whole number with commas (example: 5230 becomes 5,230).
// Precondition: value is a number.
// Postcondition: Returns the formatted text.
function formatNumber(value) {

    // Adds the commas
    const formatted = value.toLocaleString("en-US");

    return formatted;

}

// Name: formatPercent
// Desc: Formats a fraction as a percent (example: 0.372 becomes 37.2%).
// Precondition: fraction is a number (0.5 means 50%).
// Postcondition: Returns the formatted text.
function formatPercent(fraction) {

    // Converts to a percent, rounds, and adds the % sign
    const percentText = (fraction * 100).toFixed(PERCENT_DECIMALS) + "%";

    return percentText;

}

// Name: isSmallCount
// Desc: Checks whether a student count is too small to show.
// Precondition: value is a whole number.
// Postcondition: Returns true if value is below SMALL_COUNT_LIMIT.
function isSmallCount(value) {

    const isSmall = value < SMALL_COUNT_LIMIT;

    return isSmall;

}

// Name: formatCount
// Desc: Formats a student count with commas, or "<10" if it is too small to show.
// Precondition: value is a whole number.
// Postcondition: Returns the text to display.
function formatCount(value) {

    let text = SMALL_COUNT_TEXT;

    if (!isSmallCount(value)) {
        text = formatNumber(value);
    }

    return text;

}

// ===== Page building =====

// Name: fillSelect
// Desc: Fills a <select> element with options and selects one of them.
// Precondition: selectElement exists; options is a list of {value, label}.
// Postcondition: The dropdown shows the options with selectedValue chosen.
function fillSelect(selectElement, options, selectedValue) {

    // Removes any old options
    selectElement.textContent = "";

    // Adds one <option> per entry
    for (let i = 0; i < options.length; i++) {
        const optionElement = document.createElement("option");
        optionElement.value = options[i].value;
        optionElement.textContent = options[i].label;
        optionElement.selected = (options[i].value === selectedValue);
        selectElement.appendChild(optionElement);
    }

}

// Name: makeCell
// Desc: Creates a table cell (<td> or <th>) holding plain text.
// Precondition: tagName is "td" or "th"; className may be an empty string.
// Postcondition: Returns the new cell (not yet added to the page).
function makeCell(tagName, text, className) {

    const cell = document.createElement(tagName);

    // textContent treats the text as plain text, never as HTML
    cell.textContent = text;

    if (className !== "") {
        cell.className = className;
    }

    return cell;

}

// ===== Data =====

// Name: makeRangeKey
// Desc: Builds the key the sample data uses for a range of months, such as "0-4" for the first
//       to the fifth month of a semester.
// Precondition: start and end are month positions with start <= end.
// Postcondition: Returns the key text.
function makeRangeKey(start, end) {

    const key = start + "-" + end;

    return key;

}

// Name: loadJson
// Desc: Downloads a JSON file and turns it into an object.
// Precondition: The page is served by a web server (not opened by double-clicking the file).
// Postcondition: Returns the parsed object, or throws an error if the download fails.
async function loadJson(url) {

    // Asks the server for the file and waits for the answer
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Could not load " + url + " (status " + response.status + ").");
    }

    // Turns the file's text into a JavaScript object
    const data = await response.json();

    return data;

}

// ===== Charts =====

// Name: getThemeColors
// Desc: Reads the current theme's chart colors from the CSS variables.
// Precondition: A theme is set on the <html> element.
// Postcondition: Returns an object of color strings for the charts to use.
function getThemeColors() {

    const styles = getComputedStyle(document.documentElement);

    // Reads the numbered line colors (--chart-series-1, --chart-series-2, and so on)
    const series = [];
    for (let i = 1; i <= SERIES_COLOR_COUNT; i++) {
        series.push(styles.getPropertyValue("--chart-series-" + i).trim());
    }

    const colors = {
        bar: styles.getPropertyValue("--chart-bar").trim(),
        lineA: styles.getPropertyValue("--chart-line-a").trim(),
        lineB: styles.getPropertyValue("--chart-line-b").trim(),
        text: styles.getPropertyValue("--chart-text").trim(),
        grid: styles.getPropertyValue("--chart-grid").trim(),
        series: series
    };

    return colors;

}

// Name: drawChart
// Desc: Draws a Chart.js chart, replacing any earlier chart with the same key.
// Precondition: Chart.js is loaded; canvas is a <canvas> element.
// Postcondition: The chart is drawn and stored in chartStore under chartKey.
function drawChart(chartKey, canvas, config) {

    // Removes the old chart first so charts do not stack up
    if (chartStore[chartKey]) {
        chartStore[chartKey].destroy();
    }

    chartStore[chartKey] = new Chart(canvas, config);

}

// ===== Months and files =====

// Name: getMonthName
// Desc: Gets the short month name from a label such as "Aug 2026".
// Precondition: monthLabel is text with the month name first, then a space.
// Postcondition: Returns the month name, such as "Aug".
function getMonthName(monthLabel) {

    const monthName = monthLabel.split(" ")[0];

    return monthName;

}

// Name: escapeCsvCell
// Desc: Makes one value safe to put in a CSV file. A value that starts with = + - @ gets a leading
//       apostrophe so a spreadsheet will not run it as a formula, and a value with a comma, quote,
//       or line break is wrapped in quotes.
// Precondition: text is the value as text.
// Postcondition: Returns the text to write into the CSV.
function escapeCsvCell(text) {

    let safeText = text;

    // Stops spreadsheet formulas
    if (safeText.length > 0 && CSV_FORMULA_STARTS.indexOf(safeText.charAt(0)) !== -1) {
        safeText = "'" + safeText;
    }

    // Wraps values that contain a comma, a quote, or a line break (quotes are doubled)
    const needsQuotes = safeText.indexOf(",") !== -1 || safeText.indexOf("\"") !== -1 || safeText.indexOf("\n") !== -1;
    if (needsQuotes) {
        safeText = "\"" + safeText.split("\"").join("\"\"") + "\"";
    }

    return safeText;

}

// Name: downloadTextFile
// Desc: Makes the browser save a text file.
// Precondition: fileName and text are text; mimeType is a MIME type such as CSV_MIME_TYPE.
// Postcondition: The browser downloads the file.
function downloadTextFile(fileName, text, mimeType) {

    // Wraps the text in a file-like object and gives it a temporary address
    const file = new Blob([text], { type: mimeType });
    const address = URL.createObjectURL(file);

    // Clicks an invisible link to start the download, then cleans up
    const link = document.createElement("a");
    link.href = address;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(address);

}

// ===== Upload records (mock storage until there is a server) =====

// Name: readStoredJson
// Desc: Reads a saved value from this browser's storage and turns it back into data.
// Precondition: key is the storage key; fallback is what to return if nothing usable is saved.
// Postcondition: Returns the saved data, or fallback if nothing is saved, the text is unreadable, or the
//                browser blocks storage.
function readStoredJson(key, fallback) {

    let storedValue = fallback;

    // Browser storage can be blocked or hold bad text, so any problem just means "use the fallback"
    try {
        const savedText = localStorage.getItem(key);
        if (savedText !== null) {
            storedValue = JSON.parse(savedText);
        }
    } catch (error) {
        storedValue = fallback;
    }

    return storedValue;

}

// Name: writeStoredJson
// Desc: Saves data in this browser's storage as text.
// Precondition: key is the storage key; value can be turned into JSON.
// Postcondition: Returns true if it was saved, false if the browser would not store it.
function writeStoredJson(key, value) {

    let isSaved = false;

    try {
        localStorage.setItem(key, JSON.stringify(value));
        isSaved = true;
    } catch (error) {
        isSaved = false;
    }

    return isSaved;

}

// Name: loadSavedUploads
// Desc: Reads the upload records saved in this browser by the Upload Data page.
// Precondition: None.
// Postcondition: Returns a list of upload records (empty if none are saved or the saved text is unreadable).
function loadSavedUploads() {

    const savedValue = readStoredJson(UPLOADS_STORAGE_KEY, []);
    let uploads = [];

    if (Array.isArray(savedValue)) {
        uploads = savedValue;
    }

    return uploads;

}

// Name: saveUploadRecord
// Desc: Adds one upload record to the ones saved in this browser. A real server will replace this.
// Precondition: record is an object with the upload's details.
// Postcondition: Returns true if the record was saved, false if the browser would not store it.
function saveUploadRecord(record) {

    const uploads = loadSavedUploads();

    uploads.push(record);

    const isSaved = writeStoredJson(UPLOADS_STORAGE_KEY, uploads);

    return isSaved;

}

// Name: loadUploadRemovals
// Desc: Reads which uploads have been removed in this browser (the sample uploads and the saved ones).
// Precondition: None.
// Postcondition: Returns an object whose keys are upload ids and whose values are {removedAt, removedBy}.
function loadUploadRemovals() {

    const savedValue = readStoredJson(REMOVALS_STORAGE_KEY, {});
    let removals = {};

    if (savedValue !== null && typeof savedValue === "object" && !Array.isArray(savedValue)) {
        removals = savedValue;
    }

    return removals;

}

// Name: saveUploadRemoval
// Desc: Records that an upload was removed, and who removed it and when. The upload's record stays.
// Precondition: uploadId is an upload's id; removedBy is the short name of the person removing it.
// Postcondition: Returns true if the removal was saved, false if the browser would not store it.
function saveUploadRemoval(uploadId, removedBy) {

    const removals = loadUploadRemovals();

    removals[uploadId] = { removedAt: new Date().toISOString(), removedBy: removedBy };

    const isSaved = writeStoredJson(REMOVALS_STORAGE_KEY, removals);

    return isSaved;

}

// Name: getUploaderName
// Desc: Builds the short name stored with an upload or removal, such as "J. Rivera".
// Precondition: session has firstName and lastName.
// Postcondition: Returns the first initial, a dot, and the last name.
function getUploaderName(session) {

    const uploaderName = session.firstName.charAt(0) + ". " + session.lastName;

    return uploaderName;

}

// ===== Administration changes used by other pages =====

// Name: getSourcesWithAdminChanges
// Desc: Gives the data sources the Administration page saved in this browser, or the sample ones if it saved none.
// Precondition: sampleSources is the list from sample-upload-rules.json.
// Postcondition: Returns the list of data sources to use.
function getSourcesWithAdminChanges(sampleSources) {

    const adminData = loadAdminData();
    let sources = sampleSources;

    if (adminData !== null) {
        sources = adminData.sources;
    }

    return sources;

}

// Name: getUnitsWithAdminChanges
// Desc: Gives the units the Administration page saved in this browser, or the sample ones if it saved none.
// Precondition: sampleUnits is a list of {id, name} from a sample file.
// Postcondition: Returns the list of units to use.
function getUnitsWithAdminChanges(sampleUnits) {

    const adminData = loadAdminData();
    let units = sampleUnits;

    if (adminData !== null) {
        units = adminData.units;
    }

    return units;

}

// Name: logCurrentUserAction
// Desc: Adds an activity log entry for the signed-in user.
// Precondition: session is the signed-in user's session; action and detail are text.
// Postcondition: Returns true if the entry was saved, false if the browser would not store it.
function logCurrentUserAction(session, action, detail) {

    const isSaved = addActivityEntry(getUploaderName(session), action, detail);

    return isSaved;

}

// ===== Dates and times =====

// Name: padTwoDigits
// Desc: Writes a number with at least two digits ("7" becomes "07").
// Precondition: value is a whole number, 0 or more.
// Postcondition: Returns the text.
function padTwoDigits(value) {

    let text = String(value);

    if (value < 10) {
        text = "0" + value;
    }

    return text;

}

// Name: formatShortDate
// Desc: Writes a date as MM/DD, such as "09/30".
// Precondition: isoText is a date and time as text (for example "2026-09-30T17:20:00").
// Postcondition: Returns the month and day.
function formatShortDate(isoText) {

    const date = new Date(isoText);
    const shortDate = padTwoDigits(date.getMonth() + 1) + "/" + padTwoDigits(date.getDate());

    return shortDate;

}

// Name: formatDateTime
// Desc: Writes a date and time like "11/02/2026 9:14 AM".
// Precondition: isoText is a date and time as text (for example "2026-11-02T09:14:00").
// Postcondition: Returns the text.
function formatDateTime(isoText) {

    const date = new Date(isoText);
    let hour = date.getHours();
    let period = "AM";

    // Changes the 24-hour clock to the 12-hour clock
    if (hour >= 12) {
        period = "PM";
    }
    if (hour > 12) {
        hour = hour - 12;
    }
    if (hour === 0) {
        hour = 12;
    }

    const dateText = padTwoDigits(date.getMonth() + 1) + "/" + padTwoDigits(date.getDate()) + "/" + date.getFullYear();
    const timeText = hour + ":" + padTwoDigits(date.getMinutes()) + " " + period;
    const dateTimeText = dateText + " " + timeText;

    return dateTimeText;

}

// ===== Administration data and activity log (mock storage until there is a server) =====

// Name: loadAdminData
// Desc: Reads the users, units, and data sources saved by the Administration page in this browser.
// Precondition: None.
// Postcondition: Returns {users, units, sources}, or null if the Administration page has never saved anything.
function loadAdminData() {

    const savedValue = readStoredJson(ADMIN_STORAGE_KEY, null);
    let adminData = null;

    // Only accepts data that has all three lists
    if (savedValue !== null && Array.isArray(savedValue.users) && Array.isArray(savedValue.units) && Array.isArray(savedValue.sources)) {
        adminData = savedValue;
    }

    return adminData;

}

// Name: saveAdminData
// Desc: Saves the users, units, and data sources from the Administration page in this browser.
// Precondition: adminData is {users, units, sources}.
// Postcondition: Returns true if saved, false if the browser would not store it.
function saveAdminData(adminData) {

    const isSaved = writeStoredJson(ADMIN_STORAGE_KEY, adminData);

    return isSaved;

}

// Name: loadSavedActivity
// Desc: Reads the activity log entries saved in this browser.
// Precondition: None.
// Postcondition: Returns a list of entries {id, at, actor, action, detail} (empty if none).
function loadSavedActivity() {

    const savedValue = readStoredJson(ACTIVITY_STORAGE_KEY, []);
    let entries = [];

    if (Array.isArray(savedValue)) {
        entries = savedValue;
    }

    return entries;

}

// Name: addActivityEntry
// Desc: Adds one entry to the activity log: who did what, and when. A real server will write this itself.
// Precondition: actor is the short name of the person (such as "J. Rivera"); action and detail are text.
// Postcondition: Returns true if the entry was saved, false if the browser would not store it.
function addActivityEntry(actor, action, detail) {

    const entries = loadSavedActivity();
    const entry = {
        id: "act-" + Date.now() + "-" + entries.length,
        at: new Date().toISOString(),
        actor: actor,
        action: action,
        detail: detail
    };

    entries.push(entry);

    const isSaved = writeStoredJson(ACTIVITY_STORAGE_KEY, entries);

    return isSaved;

}
