// Dean of Students Impact Dashboard - Upload Data page (S5)
// Unit Staff pick a data source and a CSV file, check it against the source's rules, read the
// validation report, and confirm. Nothing is saved until Confirm upload.
// There is no server yet, so "saving" only stores a record of the upload (date, uploader, counts) in
// this browser; the file's rows are not stored. A real server must repeat every check here.
// Shared helpers (JSON loading, dropdowns, table cells, upload records) are in js/common.js.

// ===== Constants =====

const PAGE_ID = "upload";
const RULES_URL = "data/sample-upload-rules.json";
const HISTORY_PAGE = "history.html";
const NO_SOURCE_VALUE = "";
const NO_SOURCE_LABEL = "Choose a data source";
const BYTES_PER_KILOBYTE = 1024;
const BYTES_PER_MEGABYTE = 1024 * 1024;
const MAX_ERROR_ROWS_SHOWN = 100;
const ALLOWED_EXTENSIONS = ["csv", "xls", "xlsx"];
const EXCEL_EXTENSIONS = ["xls", "xlsx"];
const FIRST_DATA_ROW_NUMBER = 2;
const DATE_PATTERN = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const EMAIL_PATTERN = /[^\s@]+@[^\s@]+\.[^\s@]+/;

// A column whose name contains one of these words is treated as holding names, UMBC IDs, or emails
const IDENTIFIER_WORDS = ["name", "firstname", "lastname", "fname", "lname", "fullname", "email",
    "emailaddress", "mail", "umbc", "umbcid", "campusid", "ssn"];

const MESSAGE_BAD_FILE = "Use a CSV, XLS, or XLSX file up to 10 MB.";
const MESSAGE_TYPE_NOT_ACCEPTED_START = "This data source accepts only ";
const MESSAGE_EXCEL_NOT_READ = "This preview cannot read Excel files yet. Save the file as CSV and upload that.";
const MESSAGE_EMPTY_FILE = "This file has no rows to check.";
const MESSAGE_READ_FAILED = "The file could not be read. Try again.";
const MESSAGE_SAVE_FAILED = "Something went wrong. Try again.";
const MESSAGE_DATE_NEEDED = "Enter the survey date (MM/DD/YYYY). This file has no date column.";

// ===== State (everything that can change while the page is open) =====

// report is null until a file has been checked; wholeFileMessage is set when the whole file is rejected
const state = {
    session: null,
    rules: null,
    file: null,
    sourceId: NO_SOURCE_VALUE,
    report: null,
    wholeFileMessage: ""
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
    elements.dateError = document.getElementById("date-error");

    // Step 1 controls
    elements.unitBox = document.getElementById("unit-box");
    elements.sourceSelect = document.getElementById("source-select");
    elements.surveyDate = document.getElementById("survey-date");
    elements.dropZone = document.getElementById("drop-zone");
    elements.dropText = document.getElementById("drop-text");
    elements.dropFile = document.getElementById("drop-file");
    elements.browseButton = document.getElementById("browse-button");
    elements.fileInput = document.getElementById("file-input");
    elements.validateButton = document.getElementById("validate-button");
    elements.clearButton = document.getElementById("clear-button");

    // Step 2 report
    elements.reportEmpty = document.getElementById("report-empty");
    elements.reportWholeError = document.getElementById("report-whole-error");
    elements.reportResults = document.getElementById("report-results");
    elements.acceptedCount = document.getElementById("accepted-count");
    elements.rejectedCount = document.getElementById("rejected-count");
    elements.errorTableWrap = document.getElementById("error-table-wrap");
    elements.errorTableBody = document.getElementById("error-table-body");
    elements.errorLimitNote = document.getElementById("error-limit-note");
    elements.confirmButton = document.getElementById("confirm-button");
    elements.cancelButton = document.getElementById("cancel-button");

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

// Name: getFileExtension
// Desc: Gets the lowercase ending of a file name, without the dot ("Visits.CSV" gives "csv").
// Precondition: fileName is text.
// Postcondition: Returns the extension, or an empty string if the name has no dot.
function getFileExtension(fileName) {

    const lastDot = fileName.lastIndexOf(".");
    let extension = "";

    if (lastDot >= 0) {
        extension = fileName.substring(lastDot + 1).toLowerCase();
    }

    return extension;

}

// Name: isInList
// Desc: Checks whether a text value is in a list of texts.
// Precondition: list is an array of texts; value is text.
// Postcondition: Returns true if the value is in the list.
function isInList(list, value) {

    let isFound = false;

    for (let i = 0; i < list.length && !isFound; i++) {

        if (list[i] === value) {
            isFound = true;
        }

    }

    return isFound;

}

// Name: formatFileSize
// Desc: Turns a size in bytes into short text such as "412 KB".
// Precondition: bytes is a whole number, 0 or more.
// Postcondition: Returns the size as text.
function formatFileSize(bytes) {

    let sizeText = bytes + " B";

    if (bytes >= BYTES_PER_MEGABYTE) {
        sizeText = (bytes / BYTES_PER_MEGABYTE).toFixed(1) + " MB";
    } else if (bytes >= BYTES_PER_KILOBYTE) {
        sizeText = Math.round(bytes / BYTES_PER_KILOBYTE) + " KB";
    }

    return sizeText;

}

// Name: getUnitSources
// Desc: Gets the data sources approved for the signed-in user's unit.
// Precondition: state.rules is loaded and state.session is set.
// Postcondition: Returns a list of source objects (only this unit's sources).
function getUnitSources() {

    const unitSources = [];

    // Keeps only the sources whose unit matches the user's unit
    for (let i = 0; i < state.rules.sources.length; i++) {

        if (state.rules.sources[i].unitId === state.session.unitId) {
            unitSources.push(state.rules.sources[i]);
        }

    }

    return unitSources;

}

// Name: getSelectedSource
// Desc: Gets the data source object that is chosen in the dropdown.
// Precondition: state.rules is loaded and state.session is set.
// Postcondition: Returns the source object, or null if none is chosen.
function getSelectedSource() {

    const unitSources = getUnitSources();
    let selectedSource = null;

    for (let i = 0; i < unitSources.length && selectedSource === null; i++) {

        if (unitSources[i].id === state.sourceId) {
            selectedSource = unitSources[i];
        }

    }

    return selectedSource;

}

// ===== Data =====

// Name: loadRules
// Desc: Downloads the upload rules (limits and each unit's approved sources) from RULES_URL.
// Precondition: The page is served by a web server (not opened by double-clicking the file).
// Postcondition: Returns the parsed rules object, or throws an error if it fails.
async function loadRules() {

    // The shared loader downloads and parses the file
    const rules = await loadJson(RULES_URL);

    // Sources added or changed on the Administration page replace the sample ones
    rules.sources = getSourcesWithAdminChanges(rules.sources);

    return rules;

}

// ===== Reading and checking a file =====

// Name: parseCsvText
// Desc: Splits CSV text into rows of cells. Handles quoted cells, commas inside quotes, doubled quotes,
//       and both kinds of line break.
// Precondition: text is the whole file as text.
// Postcondition: Returns a list of rows; each row is a list of cell texts. Blank lines stay as rows
//                with one empty cell, so row positions match the file's row numbers.
function parseCsvText(text) {

    const rows = [];
    let currentRow = [];
    let currentCell = "";
    let isInsideQuotes = false;

    // Drops the invisible marker some programs put at the start of a file
    let startIndex = 0;
    if (text.charAt(0) === "﻿") {
        startIndex = 1;
    }

    // Walks through the text one character at a time
    for (let i = startIndex; i < text.length; i++) {

        const character = text.charAt(i);

        if (isInsideQuotes) {

            // Inside quotes: a doubled quote is one quote; a single quote ends the quoted part
            if (character === "\"" && text.charAt(i + 1) === "\"") {
                currentCell += "\"";
                i++;
            } else if (character === "\"") {
                isInsideQuotes = false;
            } else {
                currentCell += character;
            }

        } else if (character === "\"") {
            isInsideQuotes = true;
        } else if (character === ",") {
            currentRow.push(currentCell);
            currentCell = "";
        } else if (character === "\r") {
            // Ignored: the "\n" that follows ends the row (and a lone "\r" is rare enough to skip)
            currentCell += "";
        } else if (character === "\n") {
            currentRow.push(currentCell);
            rows.push(currentRow);
            currentRow = [];
            currentCell = "";
        } else {
            currentCell += character;
        }

    }

    // Adds the last row if the file did not end with a line break
    if (currentCell !== "" || currentRow.length > 0) {
        currentRow.push(currentCell);
        rows.push(currentRow);
    }

    return rows;

}

// Name: isIdentifierHeader
// Desc: Checks whether a column heading looks like it holds names, UMBC IDs, or email addresses.
//       The heading is split into words ("first_name" gives "first" and "name"), so "student_key" passes.
//       This is deliberately cautious: it may reject a harmless column, never the other way round.
// Precondition: header is text.
// Postcondition: Returns true if any word (or the words joined) matches IDENTIFIER_WORDS.
function isIdentifierHeader(header) {

    const lowerHeader = header.toLowerCase();
    const words = lowerHeader.split(/[^a-z0-9]+/);
    const joinedWords = words.join("");
    let isIdentifier = isInList(IDENTIFIER_WORDS, joinedWords);

    // Checks each word of the heading
    for (let i = 0; i < words.length && !isIdentifier; i++) {

        if (isInList(IDENTIFIER_WORDS, words[i])) {
            isIdentifier = true;
        }

    }

    return isIdentifier;

}

// Name: findIdentifierColumn
// Desc: Looks for a column that holds names, UMBC IDs, or email addresses: first by its heading,
//       then by looking for email-shaped values in the cells.
// Precondition: rows is the parsed file; its first row is the headings.
// Postcondition: Returns the heading of the first offending column, or an empty string if none.
function findIdentifierColumn(rows) {

    const headers = rows[0];
    let foundColumn = "";

    // Checks the headings first
    for (let i = 0; i < headers.length && foundColumn === ""; i++) {

        if (isIdentifierHeader(headers[i])) {
            foundColumn = headers[i].trim();
        }

    }

    // Then checks every cell for something shaped like an email address
    for (let r = 1; r < rows.length && foundColumn === ""; r++) {

        for (let c = 0; c < rows[r].length && foundColumn === ""; c++) {

            if (EMAIL_PATTERN.test(rows[r][c])) {
                foundColumn = headers[c];
                if (foundColumn === undefined) {
                    foundColumn = "column " + (c + 1);
                }
            }

        }

    }

    return foundColumn;

}

// Name: findColumnIndex
// Desc: Finds a column by its heading, ignoring capital letters and extra spaces.
// Precondition: headers is the list of heading texts; name is the heading to find.
// Postcondition: Returns the column's position (0 is first), or -1 if there is no such column.
function findColumnIndex(headers, name) {

    let columnIndex = -1;

    for (let i = 0; i < headers.length && columnIndex === -1; i++) {

        if (headers[i].trim().toLowerCase() === name.toLowerCase()) {
            columnIndex = i;
        }

    }

    return columnIndex;

}

// Name: parseDateText
// Desc: Turns MM/DD/YYYY text into a date, rejecting impossible dates such as 13/41/2026.
// Precondition: text is text.
// Postcondition: Returns a Date, or null if the text is not a real date in this format.
function parseDateText(text) {

    const match = DATE_PATTERN.exec(text.trim());
    let parsedDate = null;

    if (match !== null) {

        const month = Number(match[1]);
        const day = Number(match[2]);
        const year = Number(match[3]);
        const candidate = new Date(year, month - 1, day);

        // JavaScript rolls impossible dates over (Feb 31 becomes March), so check nothing moved
        if (candidate.getFullYear() === year && candidate.getMonth() === month - 1 && candidate.getDate() === day) {
            parsedDate = candidate;
        }

    }

    return parsedDate;

}

// Name: getDateProblem
// Desc: Checks one date value against the rules: a real date, not in the future, not before the earliest date.
// Precondition: text is the date as typed; state.rules is loaded.
// Postcondition: Returns the reason the date is not allowed, or an empty string if it is fine.
function getDateProblem(text) {

    const parsedDate = parseDateText(text);
    const earliestDate = parseDateText(state.rules.earliestDate);
    const today = new Date();
    let problem = "";

    if (parsedDate === null) {
        problem = "Date " + text.trim() + " is not a valid date (use MM/DD/YYYY).";
    } else if (parsedDate.getTime() > today.getTime()) {
        problem = "Date " + text.trim() + " is in the future.";
    } else if (parsedDate.getTime() < earliestDate.getTime()) {
        problem = "Date " + text.trim() + " is before " + state.rules.earliestDate + ".";
    }

    return problem;

}

// Name: isBlankRow
// Desc: Checks whether a row has nothing in any cell.
// Precondition: row is a list of cell texts.
// Postcondition: Returns true if every cell is empty or only spaces.
function isBlankRow(row) {

    let isBlank = true;

    for (let i = 0; i < row.length && isBlank; i++) {

        if (row[i].trim() !== "") {
            isBlank = false;
        }

    }

    return isBlank;

}

// Name: getCellText
// Desc: Gets the text in one cell of a row, or an empty string if the row is shorter than that.
// Precondition: row is a list of cell texts; columnIndex is 0 or more.
// Postcondition: Returns the cell's text, trimmed.
function getCellText(row, columnIndex) {

    let cellText = "";

    if (columnIndex < row.length) {
        cellText = row[columnIndex].trim();
    }

    return cellText;

}

// Name: findRowProblem
// Desc: Checks one data row against the rules and reports the first problem found.
// Precondition: row is a list of cell texts; columns holds the key, level, and date column positions
//               (dateIndex is -1 when the file has no date column; the survey date was checked earlier).
// Postcondition: Returns {column, reason} for the first problem, or null if the row is fine.
function findRowProblem(row, columns) {

    const keyText = getCellText(row, columns.keyIndex);
    const levelText = getCellText(row, columns.levelIndex);
    let problem = null;

    // Check 1: every row needs a student key
    if (keyText === "") {
        problem = { column: state.rules.keyColumn, reason: "Value is empty; every row needs a student key." };
    }

    // Check 2: the date from the file's date column (a file without one uses the typed survey date instead)
    if (problem === null && columns.dateIndex >= 0) {

        const dateText = getCellText(row, columns.dateIndex);
        let dateReason = "Value is empty; every row needs a date.";
        if (dateText !== "") {
            dateReason = getDateProblem(dateText);
        }

        if (dateReason !== "") {
            problem = { column: columns.dateName, reason: dateReason };
        }

    }

    // Check 3: the level must be one of the allowed values
    if (problem === null) {

        const allowedText = state.rules.allowedLevels.join(", ");
        let isAllowed = false;

        for (let i = 0; i < state.rules.allowedLevels.length && !isAllowed; i++) {

            if (state.rules.allowedLevels[i].toLowerCase() === levelText.toLowerCase()) {
                isAllowed = true;
            }

        }

        if (!isAllowed && levelText === "") {
            problem = { column: state.rules.levelColumn, reason: "Value is empty; every row needs a student level (" + allowedText + ")." };
        } else if (!isAllowed) {
            problem = { column: state.rules.levelColumn, reason: "\"" + levelText + "\" is not an allowed value (" + allowedText + ")." };
        }

    }

    return problem;

}

// Name: isAcceptedBySource
// Desc: Checks the file's extension against the file types the Administration page set for the source.
// Precondition: source is a data source; extension is lower-case text such as "csv".
// Postcondition: Returns true if the source accepts it (a source with no list accepts every allowed type).
function isAcceptedBySource(source, extension) {

    let isAccepted = true;

    if (Array.isArray(source.acceptedFileTypes)) {
        isAccepted = false;

        for (let i = 0; i < source.acceptedFileTypes.length; i++) {

            if (source.acceptedFileTypes[i].toLowerCase() === extension) {
                isAccepted = true;
            }

        }
    }

    return isAccepted;

}

// Name: checkFileBasics
// Desc: Checks the file's type and size before reading it.
// Precondition: file is a File object; state.rules is loaded.
// Postcondition: Returns the message to show if the file is not allowed, or an empty string if it is fine.
function checkFileBasics(file) {

    const extension = getFileExtension(file.name);
    const maxBytes = state.rules.maxFileMegabytes * BYTES_PER_MEGABYTE;
    let message = "";

    const source = getSelectedSource();

    if (!isInList(ALLOWED_EXTENSIONS, extension) || file.size > maxBytes) {
        message = MESSAGE_BAD_FILE;
    } else if (source !== null && !isAcceptedBySource(source, extension)) {
        message = MESSAGE_TYPE_NOT_ACCEPTED_START + source.acceptedFileTypes.join(", ") + " files.";
    } else if (isInList(EXCEL_EXTENSIONS, extension)) {
        message = MESSAGE_EXCEL_NOT_READ;
    }

    return message;

}

// Name: findWholeFileProblem
// Desc: Looks for a reason to reject the whole file: no rows, a column of names/UMBC IDs/emails, or
//       missing required columns.
// Precondition: rows is the parsed file; source is the chosen source.
// Postcondition: Returns the message to show, or an empty string if the file can be checked row by row.
function findWholeFileProblem(rows, source) {

    const headers = rows[0];
    const missingColumns = [];
    let message = "";

    // Check 1: there must be a heading row and at least one data row
    if (rows.length < FIRST_DATA_ROW_NUMBER) {
        message = MESSAGE_EMPTY_FILE;
    }

    // Check 2: no column of names, UMBC IDs, or email addresses
    if (message === "") {

        const identifierColumn = findIdentifierColumn(rows);
        if (identifierColumn !== "") {
            message = "This file contains names, UMBC IDs, or email addresses (column: " + identifierColumn +
                "). Remove that column and upload again.";
        }

    }

    // Check 3: the source's required columns must all be there
    if (message === "") {

        for (let i = 0; i < source.requiredColumns.length; i++) {

            if (findColumnIndex(headers, source.requiredColumns[i]) === -1) {
                missingColumns.push(source.requiredColumns[i]);
            }

        }

        if (missingColumns.length > 0) {
            message = "This file is missing required columns for " + source.name + ": " + missingColumns.join(", ") + ".";
        }

    }

    return message;

}

// Name: buildReport
// Desc: Checks a file against the chosen source's rules.
// Precondition: text is the file's text; source is the chosen source; surveyDateProblem is the reason the
//               typed survey date is not allowed ("" if fine; only used when the file has no date column).
// Postcondition: Returns {wholeFileMessage, dateMessage, accepted, rejected, errors}.
//                wholeFileMessage is set when the whole file is rejected; dateMessage is set when the file
//                has no date column and the survey date is missing or not allowed (no rows are checked then).
function buildReport(text, source, surveyDateProblem) {

    const rows = parseCsvText(text);
    const report = { wholeFileMessage: "", dateMessage: "", accepted: 0, rejected: 0, errors: [] };

    // Step 1: reasons to reject the whole file
    report.wholeFileMessage = findWholeFileProblem(rows, source);

    if (report.wholeFileMessage === "") {

        // Step 2: find where each column is; the date column is optional in the file
        const headers = rows[0];
        const columns = {
            keyIndex: findColumnIndex(headers, state.rules.keyColumn),
            levelIndex: findColumnIndex(headers, state.rules.levelColumn),
            dateIndex: findColumnIndex(headers, source.dateColumn),
            dateName: source.dateColumn
        };

        // Step 3: a file without a date column needs a good survey date before any row is checked
        if (columns.dateIndex === -1 && surveyDateProblem !== "") {
            report.dateMessage = surveyDateProblem;
        } else {

            // Step 4: check each data row; blank rows are skipped without counting
            for (let r = 1; r < rows.length; r++) {

                if (!isBlankRow(rows[r])) {

                    const problem = findRowProblem(rows[r], columns);

                    if (problem === null) {
                        report.accepted++;
                    } else {
                        report.rejected++;
                        report.errors.push({ row: r + 1, column: problem.column, reason: problem.reason });
                    }

                }

            }

        }

    }

    return report;

}

// ===== Rendering =====

// Name: renderFileBox
// Desc: Shows either the "drop a file" message or the chosen file's name and size.
// Precondition: elements has been filled by cacheElements.
// Postcondition: The drop zone matches state.file.
function renderFileBox() {

    if (state.file === null) {
        elements.dropText.hidden = false;
        elements.dropFile.hidden = true;
        elements.dropFile.textContent = "";
    } else {
        elements.dropText.hidden = true;
        elements.dropFile.hidden = false;
        elements.dropFile.textContent = state.file.name + " · " + formatFileSize(state.file.size);
    }

}

// Name: renderButtons
// Desc: Turns Validate file on only when a source is chosen and a file is picked.
// Precondition: elements has been filled by cacheElements.
// Postcondition: The Validate file button is enabled or disabled to match.
function renderButtons() {

    const isReady = state.sourceId !== NO_SOURCE_VALUE && state.file !== null;

    elements.validateButton.disabled = !isReady;

}

// Name: renderErrorTable
// Desc: Fills the table of rejected rows (the first MAX_ERROR_ROWS_SHOWN) and the note about any hidden ones.
// Precondition: state.report is set.
// Postcondition: The table body and the limit note match the report.
function renderErrorTable() {

    const errors = state.report.errors;
    const shownCount = Math.min(errors.length, MAX_ERROR_ROWS_SHOWN);

    // Rebuilds the table body
    elements.errorTableBody.textContent = "";
    for (let i = 0; i < shownCount; i++) {

        const tableRow = document.createElement("tr");
        tableRow.appendChild(makeCell("td", String(errors[i].row), ""));
        tableRow.appendChild(makeCell("td", errors[i].column, ""));
        tableRow.appendChild(makeCell("td", errors[i].reason, ""));
        elements.errorTableBody.appendChild(tableRow);

    }

    // Hides the table when nothing was rejected
    elements.errorTableWrap.hidden = errors.length === 0;

    // Tells the user when more rows were rejected than are listed
    elements.errorLimitNote.hidden = errors.length <= MAX_ERROR_ROWS_SHOWN;
    elements.errorLimitNote.textContent = "Showing the first " + MAX_ERROR_ROWS_SHOWN + " of " +
        formatNumber(errors.length) + " rejected rows.";

}

// Name: renderReport
// Desc: Shows the right card: the empty message, a whole-file rejection, or the counts and error table.
// Precondition: elements has been filled by cacheElements.
// Postcondition: The report area matches state.report and state.wholeFileMessage.
function renderReport() {

    const hasWholeFileMessage = state.wholeFileMessage !== "";
    const hasReport = state.report !== null;

    elements.reportEmpty.hidden = hasWholeFileMessage || hasReport;
    elements.reportWholeError.hidden = !hasWholeFileMessage;
    elements.reportWholeError.textContent = state.wholeFileMessage;
    elements.reportResults.hidden = !hasReport;

    if (hasReport) {
        elements.acceptedCount.textContent = formatNumber(state.report.accepted);
        elements.rejectedCount.textContent = formatNumber(state.report.rejected);
        renderErrorTable();

        // Nothing to save if every row was rejected
        elements.confirmButton.disabled = state.report.accepted === 0;
    }

}

// Name: renderAll
// Desc: Redraws the whole page from the current state.
// Precondition: state is set.
// Postcondition: The drop zone, buttons, and report match the state.
function renderAll() {

    renderFileBox();
    renderButtons();
    renderReport();

}

// ===== Starting over =====

// Name: resetReport
// Desc: Throws away any report, so the right card goes back to its empty message.
// Precondition: None.
// Postcondition: state.report and state.wholeFileMessage are empty.
function resetReport() {

    state.report = null;
    state.wholeFileMessage = "";

}

// Name: resetPage
// Desc: Clears the chosen file, source, survey date, and report (used by Clear and Cancel).
// Precondition: elements has been filled by cacheElements.
// Postcondition: The page looks like it did when it first opened.
function resetPage() {

    state.file = null;
    state.sourceId = NO_SOURCE_VALUE;
    resetReport();

    elements.sourceSelect.value = NO_SOURCE_VALUE;
    elements.surveyDate.value = "";
    elements.fileInput.value = "";
    elements.dateError.hidden = true;
    elements.surveyDate.classList.remove("invalid");
    hideError();

    renderAll();

}

// Name: chooseFile
// Desc: Remembers a file the user picked or dropped and clears any older report.
// Precondition: file is a File object.
// Postcondition: state.file is the new file and the page is redrawn.
function chooseFile(file) {

    state.file = file;
    resetReport();
    hideError();
    renderAll();

}

// ===== Controls =====

// Name: setupControls
// Desc: Fills the unit box and source dropdown, and connects every control to its handler.
// Precondition: state.session and state.rules are set; elements is filled.
// Postcondition: The controls are ready.
function setupControls() {

    // The unit comes from the account and cannot be changed (BR-18)
    elements.unitBox.textContent = state.session.unitName + " (your unit)";

    // Source dropdown: a prompt first, then the unit's approved sources
    const sourceOptions = [{ value: NO_SOURCE_VALUE, label: NO_SOURCE_LABEL }];
    const unitSources = getUnitSources();
    for (let i = 0; i < unitSources.length; i++) {
        sourceOptions.push({ value: unitSources[i].id, label: unitSources[i].name });
    }
    fillSelect(elements.sourceSelect, sourceOptions, NO_SOURCE_VALUE);

    // Connects each control to its handler function
    elements.sourceSelect.addEventListener("change", handleSourceChange);
    elements.surveyDate.addEventListener("input", handleSurveyDateInput);
    elements.browseButton.addEventListener("click", handleBrowseClick);
    elements.fileInput.addEventListener("change", handleFileInputChange);
    elements.dropZone.addEventListener("dragover", handleDragOver);
    elements.dropZone.addEventListener("dragleave", handleDragLeave);
    elements.dropZone.addEventListener("drop", handleDrop);
    elements.validateButton.addEventListener("click", handleValidateClick);
    elements.clearButton.addEventListener("click", handleClearClick);
    elements.confirmButton.addEventListener("click", handleConfirmClick);
    elements.cancelButton.addEventListener("click", handleCancelClick);

}

// ===== Event handlers =====

// Name: handleSourceChange
// Desc: Runs when the data source dropdown changes. An older report no longer applies.
// Precondition: setupControls has run.
// Postcondition: state.sourceId matches the dropdown and the report is cleared.
function handleSourceChange() {

    state.sourceId = elements.sourceSelect.value;
    resetReport();
    renderAll();

}

// Name: handleSurveyDateInput
// Desc: Runs when the survey date is typed. Hides its error message and clears an older report.
// Precondition: setupControls has run.
// Postcondition: The date error is hidden and the report is cleared.
function handleSurveyDateInput() {

    elements.dateError.hidden = true;
    elements.surveyDate.classList.remove("invalid");
    resetReport();
    renderReport();

}

// Name: handleBrowseClick
// Desc: Runs when "browse" is clicked. Opens the file picker.
// Precondition: setupControls has run.
// Postcondition: The browser's file picker opens.
function handleBrowseClick() {

    elements.fileInput.click();

}

// Name: handleFileInputChange
// Desc: Runs when a file is picked in the file picker.
// Precondition: setupControls has run.
// Postcondition: The picked file becomes the chosen file (if one was picked).
function handleFileInputChange() {

    if (elements.fileInput.files.length > 0) {
        chooseFile(elements.fileInput.files[0]);
    }

}

// Name: handleDragOver
// Desc: Runs while a file is dragged over the drop zone. Allows the drop and highlights the zone.
// Precondition: setupControls has run; event is the drag event.
// Postcondition: The zone is highlighted.
function handleDragOver(event) {

    event.preventDefault();
    elements.dropZone.classList.add("dragging");

}

// Name: handleDragLeave
// Desc: Runs when a dragged file leaves the drop zone.
// Precondition: setupControls has run.
// Postcondition: The highlight is removed.
function handleDragLeave() {

    elements.dropZone.classList.remove("dragging");

}

// Name: handleDrop
// Desc: Runs when a file is dropped on the drop zone. Only the first file is used.
// Precondition: setupControls has run; event is the drop event.
// Postcondition: The dropped file becomes the chosen file.
function handleDrop(event) {

    event.preventDefault();
    elements.dropZone.classList.remove("dragging");

    if (event.dataTransfer.files.length > 0) {
        chooseFile(event.dataTransfer.files[0]);
    }

}

// Name: handleFileRead
// Desc: Runs when the browser has finished reading the file's text. Checks the file and shows the report.
// Precondition: event.target.result is the file's text; a source and file are chosen.
// Postcondition: state.report or state.wholeFileMessage is set and the page is redrawn.
function handleFileRead(event) {

    const source = getSelectedSource();
    const surveyDateProblem = getSurveyDateProblem();

    // Step 1: check the file's rows against the source's rules
    const report = buildReport(event.target.result, source, surveyDateProblem);

    // Step 2: keep the whole-file rejection, ask for the survey date, or keep the row-by-row report
    if (report.wholeFileMessage !== "") {
        state.wholeFileMessage = report.wholeFileMessage;
        state.report = null;
    } else if (report.dateMessage !== "") {
        state.wholeFileMessage = "";
        state.report = null;
        elements.dateError.textContent = report.dateMessage;
        elements.dateError.hidden = false;
        elements.surveyDate.classList.add("invalid");
    } else {
        state.wholeFileMessage = "";
        state.report = report;
    }

    renderAll();

}

// Name: handleFileReadError
// Desc: Runs if the browser could not read the file.
// Precondition: None.
// Postcondition: The whole-file message says the file could not be read.
function handleFileReadError() {

    state.report = null;
    state.wholeFileMessage = MESSAGE_READ_FAILED;
    renderAll();

}

// Name: getSurveyDateProblem
// Desc: Checks the typed survey date. It matters only when the file has no date column; the checks on a
//       file's own date column ignore it.
// Precondition: elements has been filled by cacheElements; state.rules is loaded.
// Postcondition: Returns the reason the survey date is not allowed, or an empty string if it is fine.
function getSurveyDateProblem() {

    const typedDate = elements.surveyDate.value.trim();
    let problem = "";

    if (typedDate === "") {
        problem = MESSAGE_DATE_NEEDED;
    } else {
        problem = getDateProblem(typedDate);
    }

    return problem;

}

// Name: handleValidateClick
// Desc: Runs when Validate file is clicked. Checks the file's type and size, then reads and checks it.
// Precondition: A source is chosen and a file is picked (the button is disabled otherwise).
// Postcondition: The report (or a whole-file rejection) is shown.
function handleValidateClick() {

    // Step 1: type and size
    const basicsMessage = checkFileBasics(state.file);

    if (basicsMessage !== "") {
        state.report = null;
        state.wholeFileMessage = basicsMessage;
        renderAll();
    } else {

        // Step 2: read the file's text; handleFileRead continues from there
        const reader = new FileReader();
        reader.addEventListener("load", handleFileRead);
        reader.addEventListener("error", handleFileReadError);
        reader.readAsText(state.file);

    }

}

// Name: handleClearClick
// Desc: Runs when Clear is clicked. Resets the card and the report.
// Precondition: setupControls has run.
// Postcondition: The page is back to its starting state.
function handleClearClick() {

    resetPage();

}

// Name: handleCancelClick
// Desc: Runs when Cancel is clicked. Discards the file and the report.
// Precondition: setupControls has run.
// Postcondition: The page is back to its starting state.
function handleCancelClick() {

    resetPage();

}

// Name: buildUploadRecord
// Desc: Builds the record of an upload that goes into Upload History.
// Precondition: state.report is set; a source is chosen; state.session is set.
// Postcondition: Returns the record (date, file, source, uploader, unit, counts, status).
function buildUploadRecord() {

    const source = getSelectedSource();
    const record = {
        id: "upload-" + Date.now(),
        uploadedAt: new Date().toISOString(),
        fileName: state.file.name,
        sourceId: source.id,
        sourceName: source.name,
        unitId: state.session.unitId,
        uploadedBy: getUploaderName(state.session),
        accepted: state.report.accepted,
        rejected: state.report.rejected,
        status: "Active"
    };

    return record;

}

// Name: handleConfirmClick
// Desc: Runs when Confirm upload is clicked. Records the upload and opens Upload History.
// Precondition: A report with at least one accepted row is showing.
// Postcondition: The upload record is saved and the browser moves to Upload History, or an error shows.
function handleConfirmClick() {

    const record = buildUploadRecord();
    const isSaved = saveUploadRecord(record);

    if (isSaved) {
        logCurrentUserAction(state.session, "Uploaded file", record.fileName + " (" + record.sourceName + ")");
        window.location.href = HISTORY_PAGE;
    } else {
        showError(MESSAGE_SAVE_FAILED);
    }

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
// Desc: Starts the page: signs the user in through the shared shell, loads the rules, and sets up the controls.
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

    // Loads the upload rules; shows an error and stops if it fails
    try {
        state.rules = await loadRules();
    } catch (error) {
        showError("The upload rules could not be loaded. Open this page through a local server " +
            "(VS Code Live Server, or run: python -m http.server) instead of double-clicking the file. " +
            "Details: " + error.message);
        return;
    }

    setupControls();
    renderAll();

}

init();
