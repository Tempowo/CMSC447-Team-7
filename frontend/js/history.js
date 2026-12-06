// Dean of Students Impact Dashboard - Upload History page (S6)
// Lists a unit's uploads, newest first. Unit Staff can remove their own unit's uploads (after a
// confirmation); Administrators can view any unit but cannot remove.
// There is no server yet: the past uploads come from a sample file, uploads made on the Upload Data page
// and removals are kept in this browser. A real server must do the removal and check the user's unit.
// Shared helpers (JSON loading, dropdowns, table cells, number formatting, upload records) are in js/common.js.

// ===== Constants =====

const PAGE_ID = "history";
const UPLOADS_URL = "data/sample-upload-history.json";
const RULES_URL = "data/sample-upload-rules.json";
const ALL_SOURCES_KEY = "all";
const ALL_SOURCES_LABEL = "All sources";
const STATUS_ACTIVE = "Active";
const STATUS_REMOVED = "Removed";
const NO_ACTION_TEXT = "—";
const REMOVE_LINK_TEXT = "Remove";
const MESSAGE_REMOVE_FAILED = "Something went wrong. Try again.";

// ===== State (everything that can change while the page is open) =====

// units and sourcesList never change after loading; uploads is rebuilt after every removal
const state = {
    session: null,
    units: [],
    sourcesList: [],
    seedUploads: [],
    uploads: [],
    unitId: "",
    sourceId: ALL_SOURCES_KEY,
    pendingRemoveId: ""
};

// ===== Page elements (looked up once by cacheElements, then reused) =====

const elements = {};

// Name: cacheElements
// Desc: Finds every page element the script needs and saves it in the elements object.
// Precondition: The page has finished loading (this script runs at the end of the body).
// Postcondition: elements holds a reference to each control and panel.
function cacheElements() {

    // Messages
    elements.errorMessage = document.getElementById("error-message");

    // Controls
    elements.unitGroup = document.getElementById("unit-group");
    elements.unitSelect = document.getElementById("unit-select");
    elements.sourceSelect = document.getElementById("source-select");

    // Table panel
    elements.panelTitle = document.getElementById("panel-title");
    elements.historyEmpty = document.getElementById("history-empty");
    elements.historyBox = document.getElementById("history-box");
    elements.historyTableBody = document.getElementById("history-table-body");
    elements.actionHeader = document.getElementById("action-header");

    // Remove confirmation dialog
    elements.removeDialog = document.getElementById("remove-dialog");
    elements.removeText = document.getElementById("remove-text");
    elements.removeConfirm = document.getElementById("remove-confirm");
    elements.removeCancel = document.getElementById("remove-cancel");

}

// ===== Small helpers =====

// Name: showError
// Desc: Shows a readable error message at the top of the page.
// Precondition: message is text; elements has been filled by cacheElements.
// Postcondition: The error paragraph is visible with the message.
function showError(message) {

    elements.errorMessage.textContent = message;
    elements.errorMessage.hidden = false;

}

// Name: hideError
// Desc: Hides the error message at the top of the page.
// Precondition: elements has been filled by cacheElements.
// Postcondition: The error paragraph is hidden.
function hideError() {

    elements.errorMessage.textContent = "";
    elements.errorMessage.hidden = true;

}

// Name: findUnitName
// Desc: Finds a unit's name by its id.
// Precondition: state.units is loaded; unitId is text.
// Postcondition: Returns the unit's name, or the id itself if there is no such unit.
function findUnitName(unitId) {

    let unitName = unitId;
    let isFound = false;

    // Looks through the units list until the id matches
    for (let i = 0; i < state.units.length && !isFound; i++) {

        if (state.units[i].id === unitId) {
            unitName = state.units[i].name;
            isFound = true;
        }

    }

    return unitName;

}

// Name: findUploadById
// Desc: Finds one upload in the merged list by its id.
// Precondition: state.uploads is built; uploadId is text.
// Postcondition: Returns the upload object, or null if there is none with that id.
function findUploadById(uploadId) {

    let foundUpload = null;

    for (let i = 0; i < state.uploads.length && foundUpload === null; i++) {

        if (state.uploads[i].id === uploadId) {
            foundUpload = state.uploads[i];
        }

    }

    return foundUpload;

}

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

// Name: getStatusText
// Desc: Gets the text for an upload's Status column: "Active", or "Removed 09/30 by J. Rivera".
// Precondition: upload is an upload object.
// Postcondition: Returns the text.
function getStatusText(upload) {

    let statusText = STATUS_ACTIVE;

    if (upload.status === STATUS_REMOVED) {
        statusText = STATUS_REMOVED + " " + formatShortDate(upload.removedAt) + " by " + upload.removedBy;
    }

    return statusText;

}

// Name: canRemove
// Desc: Decides whether the signed-in user may remove an upload: Unit Staff, their own unit's upload,
//       and only while it is still active. Administrators never remove.
// Precondition: state.session is set; upload is an upload object.
// Postcondition: Returns true if the Remove link should be offered.
function canRemove(upload) {

    const isStaff = state.session.role === ROLE_STAFF;
    const isOwnUnit = upload.unitId === state.session.unitId;
    const isActive = upload.status === STATUS_ACTIVE;
    const isAllowed = isStaff && isOwnUnit && isActive;

    return isAllowed;

}

// ===== Data =====

// Name: loadHistoryData
// Desc: Downloads the sample past uploads and the upload rules (for each unit's sources).
// Precondition: The page is served by a web server (not opened by double-clicking the file).
// Postcondition: state.units, state.sourcesList, and state.seedUploads are filled, or an error is thrown.
async function loadHistoryData() {

    // The shared loader downloads and parses each file
    const history = await loadJson(UPLOADS_URL);
    const rules = await loadJson(RULES_URL);

    state.units = history.units;
    state.seedUploads = history.uploads;
    state.sourcesList = rules.sources;

}

// Name: buildUploads
// Desc: Builds the full list of uploads: the sample ones plus the ones made in this browser, with any
//       removals made in this browser applied.
// Precondition: state.seedUploads is loaded.
// Postcondition: state.uploads holds one object per upload (the saved ones are copied, not changed).
function buildUploads() {

    const savedUploads = loadSavedUploads();
    const removals = loadUploadRemovals();
    const allUploads = state.seedUploads.concat(savedUploads);
    const mergedUploads = [];

    for (let i = 0; i < allUploads.length; i++) {

        // Works on a copy so the loaded data is never changed
        const upload = Object.assign({}, allUploads[i]);

        // A removal made in this browser marks the upload as removed
        if (removals[upload.id] !== undefined) {
            upload.status = STATUS_REMOVED;
            upload.removedAt = removals[upload.id].removedAt;
            upload.removedBy = removals[upload.id].removedBy;
        }

        mergedUploads.push(upload);

    }

    state.uploads = mergedUploads;

}

// Name: getUnitSources
// Desc: Gets the data sources approved for one unit.
// Precondition: state.sourcesList is loaded; unitId is text.
// Postcondition: Returns a list of source objects.
function getUnitSources(unitId) {

    const unitSources = [];

    for (let i = 0; i < state.sourcesList.length; i++) {

        if (state.sourcesList[i].unitId === unitId) {
            unitSources.push(state.sourcesList[i]);
        }

    }

    return unitSources;

}

// Name: sortNewestFirst
// Desc: Comparison function for sort: puts the more recent upload first.
// Precondition: a and b are upload objects.
// Postcondition: Returns a negative number if a is newer, positive if b is newer, 0 if the same.
function sortNewestFirst(a, b) {

    const difference = new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime();

    return difference;

}

// Name: getVisibleUploads
// Desc: Gets the uploads for the selected unit and source, newest first.
// Precondition: state.uploads is built; state.unitId and state.sourceId are set.
// Postcondition: Returns a list of upload objects.
function getVisibleUploads() {

    const visibleUploads = [];

    // Keeps the uploads that match the unit and, unless "All sources" is chosen, the source
    for (let i = 0; i < state.uploads.length; i++) {

        const matchesUnit = state.uploads[i].unitId === state.unitId;
        const matchesSource = state.sourceId === ALL_SOURCES_KEY || state.uploads[i].sourceId === state.sourceId;

        if (matchesUnit && matchesSource) {
            visibleUploads.push(state.uploads[i]);
        }

    }

    visibleUploads.sort(sortNewestFirst);

    return visibleUploads;

}

// ===== Controls =====

// Name: fillSourceSelect
// Desc: Fills the Source dropdown with "All sources" and the selected unit's sources.
// Precondition: state.sourcesList is loaded; state.unitId and state.sourceId are set.
// Postcondition: The dropdown lists the sources and shows the selected one.
function fillSourceSelect() {

    const sourceOptions = [{ value: ALL_SOURCES_KEY, label: ALL_SOURCES_LABEL }];
    const unitSources = getUnitSources(state.unitId);

    for (let i = 0; i < unitSources.length; i++) {
        sourceOptions.push({ value: unitSources[i].id, label: unitSources[i].name });
    }

    fillSelect(elements.sourceSelect, sourceOptions, state.sourceId);

}

// Name: setupControls
// Desc: Fills the dropdowns and connects every control to its handler. Only Administrators get the
//       Unit dropdown.
// Precondition: state is loaded and state.unitId is set; elements is filled.
// Postcondition: The controls are ready.
function setupControls() {

    // Administrators can look at any unit; Unit Staff only ever see their own
    if (state.session.role === ROLE_ADMIN) {

        const unitOptions = [];
        for (let i = 0; i < state.units.length; i++) {
            unitOptions.push({ value: state.units[i].id, label: state.units[i].name });
        }
        fillSelect(elements.unitSelect, unitOptions, state.unitId);
        elements.unitGroup.hidden = false;

    }

    fillSourceSelect();

    // Connects each control to its handler function
    elements.unitSelect.addEventListener("change", handleUnitChange);
    elements.sourceSelect.addEventListener("change", handleSourceChange);
    elements.historyTableBody.addEventListener("click", handleTableClick);
    elements.removeConfirm.addEventListener("click", handleRemoveConfirmClick);
    elements.removeCancel.addEventListener("click", handleRemoveCancelClick);
    elements.removeDialog.addEventListener("close", handleDialogClose);

}

// ===== Rendering =====

// Name: makeStatusCell
// Desc: Creates the Status cell: green text for Active, red text for Removed (the words say it too).
// Precondition: upload is an upload object.
// Postcondition: Returns the new cell (not yet added to the page).
function makeStatusCell(upload) {

    let className = "status-active";

    if (upload.status === STATUS_REMOVED) {
        className = "status-removed";
    }

    const cell = makeCell("td", getStatusText(upload), className);

    return cell;

}

// Name: makeActionCell
// Desc: Creates the Action cell: a Remove button if the user may remove this upload, otherwise a dash.
// Precondition: upload is an upload object; state.session is set.
// Postcondition: Returns the new cell (not yet added to the page).
function makeActionCell(upload) {

    const cell = makeCell("td", "", "");

    if (canRemove(upload)) {

        // The button remembers which upload it belongs to; one click handler on the table reads it
        const button = document.createElement("button");
        button.type = "button";
        button.className = "link-button";
        button.textContent = REMOVE_LINK_TEXT;
        button.dataset.uploadId = upload.id;
        button.setAttribute("aria-label", REMOVE_LINK_TEXT + " " + upload.fileName);
        cell.appendChild(button);

    } else {
        cell.textContent = NO_ACTION_TEXT;
    }

    return cell;

}

// Name: makeUploadRow
// Desc: Creates one table row for an upload.
// Precondition: upload is an upload object; includeAction is true when the Action column is shown.
// Postcondition: Returns the new row (not yet added to the page).
function makeUploadRow(upload, includeAction) {

    const row = document.createElement("tr");

    row.appendChild(makeCell("td", formatDateTime(upload.uploadedAt), "nowrap"));
    row.appendChild(makeCell("td", upload.fileName, ""));
    row.appendChild(makeCell("td", upload.sourceName, ""));
    row.appendChild(makeCell("td", upload.uploadedBy, ""));
    row.appendChild(makeCell("td", formatNumber(upload.accepted), "num"));
    row.appendChild(makeCell("td", formatNumber(upload.rejected), "num"));
    row.appendChild(makeStatusCell(upload));

    if (includeAction) {
        row.appendChild(makeActionCell(upload));
    }

    return row;

}

// Name: renderTable
// Desc: Draws the uploads table, or the empty message if there are none. Administrators get no Action column.
// Precondition: state.uploads is built; state.unitId and state.sourceId are set.
// Postcondition: The panel title, table, and empty message match the selection.
function renderTable() {

    const visibleUploads = getVisibleUploads();
    const includeAction = state.session.role === ROLE_STAFF;

    elements.panelTitle.textContent = findUnitName(state.unitId) + " uploads";
    elements.actionHeader.hidden = !includeAction;

    // Rebuilds the table body
    elements.historyTableBody.textContent = "";
    for (let i = 0; i < visibleUploads.length; i++) {
        elements.historyTableBody.appendChild(makeUploadRow(visibleUploads[i], includeAction));
    }

    // Shows the empty message instead of the table when nothing matches
    elements.historyEmpty.hidden = visibleUploads.length > 0;
    elements.historyBox.hidden = visibleUploads.length === 0;

}

// ===== Event handlers =====

// Name: handleUnitChange
// Desc: Runs when the Unit dropdown changes (Administrators only). The source filter starts again at "All sources".
// Precondition: setupControls has run.
// Postcondition: The page shows the chosen unit's uploads.
function handleUnitChange() {

    state.unitId = elements.unitSelect.value;
    state.sourceId = ALL_SOURCES_KEY;
    fillSourceSelect();
    renderTable();

}

// Name: handleSourceChange
// Desc: Runs when the Source dropdown changes.
// Precondition: setupControls has run.
// Postcondition: The table shows only the chosen source (or all sources).
function handleSourceChange() {

    state.sourceId = elements.sourceSelect.value;
    renderTable();

}

// Name: handleTableClick
// Desc: Runs when anything in the table is clicked. If it was a Remove button, opens the confirmation dialog.
// Precondition: setupControls has run; event is the click event.
// Postcondition: The dialog is open for that upload, or nothing happens.
function handleTableClick(event) {

    const button = event.target.closest("button[data-upload-id]");

    if (button !== null) {

        const upload = findUploadById(button.dataset.uploadId);

        // Checks again that this user may remove this upload before asking
        if (upload !== null && canRemove(upload)) {
            state.pendingRemoveId = upload.id;
            elements.removeText.textContent = formatNumber(upload.accepted) + " rows from " + upload.fileName +
                " will be taken off the dashboard. The upload's record stays in this history.";
            elements.removeDialog.showModal();
        }

    }

}

// Name: handleRemoveConfirmClick
// Desc: Runs when Remove is clicked in the dialog. Records the removal and redraws the table.
// Precondition: The dialog is open and state.pendingRemoveId is set.
// Postcondition: The upload shows as Removed, or an error message appears.
function handleRemoveConfirmClick() {

    const upload = findUploadById(state.pendingRemoveId);
    let isSaved = false;

    // Checks once more that the removal is allowed
    if (upload !== null && canRemove(upload)) {
        isSaved = saveUploadRemoval(upload.id, getUploaderName(state.session));
    }

    elements.removeDialog.close();

    if (isSaved) {
        hideError();
        buildUploads();
        renderTable();
    } else {
        showError(MESSAGE_REMOVE_FAILED);
    }

}

// Name: handleRemoveCancelClick
// Desc: Runs when Cancel is clicked in the dialog.
// Precondition: The dialog is open.
// Postcondition: The dialog closes and nothing is removed.
function handleRemoveCancelClick() {

    elements.removeDialog.close();

}

// Name: handleDialogClose
// Desc: Runs whenever the dialog closes (Remove, Cancel, or the Escape key).
// Precondition: setupControls has run.
// Postcondition: No upload is waiting to be removed.
function handleDialogClose() {

    state.pendingRemoveId = "";

}

// Name: handleThemeChanged
// Desc: Runs after the theme button (in the shared shell) switches themes. This page has no charts.
// Precondition: shell.js has applied the new theme.
// Postcondition: Nothing needs redrawing.
function handleThemeChanged() {

    // Nothing to redraw: the page's colors come from CSS variables
    return;

}

// ===== Start =====

// Name: init
// Desc: Starts the page: signs the user in through the shared shell, loads the data, and draws the table.
// Precondition: The page and scripts (shell.js and common.js first) have finished loading.
// Postcondition: The page is shown, or the user is sent to login / shown "Access denied", or an
//                error message explains what went wrong.
async function init() {

    // Starts the shared shell (theme, session, sidebar). It returns false if the user cannot stay on this page
    const mayContinue = startShell(PAGE_ID, handleThemeChanged);
    if (!mayContinue) {
        return;
    }

    // Saves references to the page elements
    cacheElements();
    state.session = getSession();

    // Loads the data; shows an error and stops if it fails
    try {
        await loadHistoryData();
    } catch (error) {
        showError("The upload history could not be loaded. Open this page through a local server " +
            "(VS Code Live Server, or run: python -m http.server) instead of double-clicking the file. " +
            "Details: " + error.message);
        return;
    }

    // Unit Staff see their own unit; Administrators start on the first unit in the list
    state.unitId = state.units[0].id;
    if (state.session.role === ROLE_STAFF) {
        state.unitId = state.session.unitId;
    }

    buildUploads();
    setupControls();
    renderTable();

}

init();
