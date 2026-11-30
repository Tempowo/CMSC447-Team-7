// Dean of Students Impact Dashboard - Unit page (S3)
// Shows one unit's numbers for a semester, a range of months, and a data source.
// Unit Staff see their own unit. Administrators can pick any unit.
// To use real data later, only DATA_URL (and the loadData function) should need to change.
// Shared helpers (number formatting, suppression of small counts, charts) are in js/common.js.

// ===== Constants =====

const DATA_URL = "data/sample-data.json";
const PAGE_ID = "unit";
const DEFAULT_UNIT_ID = "retriever-essentials";
const UNIT_QUERY_NAME = "unit";
const ALL_SOURCES_KEY = "all";
const ALL_SOURCES_LABEL = "All sources";
const NO_VALUE_TEXT = "-";
const METRIC_SUB_TEXT = "Total for the selected months";
const PAGE_TITLE_END = " - Dean of Students Impact Dashboard";
const VALUE_LABEL_FONT = "12px sans-serif";
const VALUE_LABEL_GAP = 6;
const CHART_TOP_PADDING = 22;
const CSV_MIME_TYPE = "text/csv;charset=utf-8;";
const CSV_HEADER = ["Population", "Students", "% of population"];
const CSV_LINE_BREAK = "\r\n";
const CSV_FORMULA_STARTS = "=+-@\t\r";

// ===== State (everything that can change while the page is open) =====

// startMonth and endMonth are month positions inside the semester (0 is the first month)
const state = {
    data: null,
    session: null,
    unitId: DEFAULT_UNIT_ID,
    semester: null,
    startMonth: 0,
    endMonth: 0,
    sourceId: ALL_SOURCES_KEY
};

// ===== Page elements (looked up once by cacheElements, then reused) =====

const elements = {};

// Name: cacheElements
// Desc: Finds every page element the script needs and saves it in the elements object.
// Precondition: The page has finished loading (this script runs at the end of the body).
// Postcondition: elements holds a reference to each control and key-number card.
function cacheElements() {

    // Header and messages
    elements.unitTitle = document.getElementById("unit-title");
    elements.errorMessage = document.getElementById("error-message");

    // Controls
    elements.unitGroup = document.getElementById("unit-group");
    elements.unitSelect = document.getElementById("unit-select");
    elements.semesterSelect = document.getElementById("semester-select");
    elements.fromSelect = document.getElementById("from-select");
    elements.toSelect = document.getElementById("to-select");
    elements.sourceSelect = document.getElementById("source-select");
    elements.exportMenu = document.getElementById("export-menu");
    elements.exportCsvButton = document.getElementById("export-csv");
    elements.exportPdfButton = document.getElementById("export-pdf");

    // Key number cards
    elements.kpiUnique = document.getElementById("kpi-unique");
    elements.kpiUniqueSub = document.getElementById("kpi-unique-sub");
    elements.kpiVisits = document.getElementById("kpi-visits");
    elements.kpiVisitsSub = document.getElementById("kpi-visits-sub");
    elements.kpiRepeat = document.getElementById("kpi-repeat");
    elements.kpiRepeatSub = document.getElementById("kpi-repeat-sub");
    elements.kpiMetricLabel = document.getElementById("kpi-metric-label");
    elements.kpiMetric = document.getElementById("kpi-metric");
    elements.kpiMetricSub = document.getElementById("kpi-metric-sub");

    // Panels
    elements.visitsEmpty = document.getElementById("visits-empty");
    elements.visitsBox = document.getElementById("visits-box");
    elements.visitsCanvas = document.getElementById("visits-chart");
    elements.populationEmpty = document.getElementById("population-empty");
    elements.populationBox = document.getElementById("population-box");
    elements.populationTableBody = document.getElementById("population-table-body");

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

// Name: findUnit
// Desc: Finds a unit in the data by its id.
// Precondition: state.data is loaded; unitId is text (it may come from the address bar).
// Postcondition: Returns the unit {id, name}, or null if there is no such unit.
function findUnit(unitId) {

    let foundUnit = null;

    // Looks through the units list until the id matches
    for (let i = 0; i < state.data.units.length && foundUnit === null; i++) {

        if (state.data.units[i].id === unitId) {
            foundUnit = state.data.units[i];
        }

    }

    return foundUnit;

}

// Name: getStartingUnitId
// Desc: Decides which unit the page opens on. Unit Staff always get their own unit. An Administrator
//       gets the unit named in the address (unit.html?unit=mosaic) or the default unit.
// Precondition: state.data and state.session are set.
// Postcondition: Returns the id of a unit that exists in the data.
function getStartingUnitId() {

    let unitId = DEFAULT_UNIT_ID;

    if (state.session.role === ROLE_STAFF) {

        // Unit Staff cannot look at other units
        unitId = state.session.unitId;

    } else {

        // Uses the unit from the address only if it is a real unit
        const requestedId = new URLSearchParams(window.location.search).get(UNIT_QUERY_NAME);
        if (requestedId !== null && findUnit(requestedId) !== null) {
            unitId = requestedId;
        }

    }

    return unitId;

}

// Name: getPage
// Desc: Gets the data for the selected unit and semester.
// Precondition: state.data, state.unitId, and state.semester are set.
// Postcondition: Returns the unit page object from the sample data.
function getPage() {

    const page = state.data.unitPages[state.semester][state.unitId];

    return page;

}

// Name: getView
// Desc: Gets the numbers for the selected data source ("All sources" or one source).
// Precondition: state.data, state.unitId, state.semester, and state.sourceId are set.
// Postcondition: Returns the view object holding the counts for that source.
function getView() {

    const view = getPage().data[state.sourceId];

    return view;

}

// Name: sumRange
// Desc: Adds up the values of a month-by-month list from one month to another. Only use this for
//       counts that can be added (visits and activity counts), never for unique students.
// Precondition: values is a list with one number per month; start <= end.
// Postcondition: Returns the total.
function sumRange(values, start, end) {

    let total = 0;

    for (let i = start; i <= end; i++) {
        total = total + values[i];
    }

    return total;

}

// ===== Data =====

// Name: loadData
// Desc: Downloads the dashboard numbers from DATA_URL.
// Precondition: The page is served by a web server (not opened by double-clicking the file).
// Postcondition: Returns the parsed JSON object, or throws an error if it fails.
async function loadData() {

    // The shared loader downloads and parses the file
    const data = await loadJson(DATA_URL);

    return data;

}

// ===== Chart helpers =====

// Name: drawBarValueLabels
// Desc: Chart.js plugin step that writes each bar's value just above the bar.
// Precondition: chart is a bar chart with one dataset.
// Postcondition: The values are drawn on the chart's canvas.
function drawBarValueLabels(chart) {

    const colors = getThemeColors();
    const context = chart.ctx;
    const bars = chart.getDatasetMeta(0).data;
    const values = chart.data.datasets[0].data;

    // Saves the canvas settings so the text style does not leak into other drawing
    context.save();
    context.fillStyle = colors.text;
    context.font = VALUE_LABEL_FONT;
    context.textAlign = "center";
    context.textBaseline = "bottom";

    // Writes one value above each bar
    for (let i = 0; i < bars.length; i++) {
        context.fillText(formatNumber(values[i]), bars[i].x, bars[i].y - VALUE_LABEL_GAP);
    }

    context.restore();

}

// The plugin object Chart.js uses (it calls drawBarValueLabels after the bars are drawn)
const VALUE_LABEL_PLUGIN = {
    id: "valueLabels",
    afterDatasetsDraw: drawBarValueLabels
};

// Name: getMonthName
// Desc: Gets the short month name from a label such as "Aug 2026".
// Precondition: monthLabel is text with the month name first, then a space.
// Postcondition: Returns the month name, such as "Aug".
function getMonthName(monthLabel) {

    const monthName = monthLabel.split(" ")[0];

    return monthName;

}

// ===== Controls =====

// Name: fillMonthSelects
// Desc: Fills the From and To dropdowns with the semester's months and selects the current range.
// Precondition: state.data, state.unitId, state.semester, state.startMonth, and state.endMonth are set.
// Postcondition: Both dropdowns list every month and show the selected months.
function fillMonthSelects() {

    const months = getPage().months;
    const monthOptions = [];

    // The option value is the month's position; the label is text such as "Aug 2026"
    for (let i = 0; i < months.length; i++) {
        monthOptions.push({ value: String(i), label: months[i] });
    }

    fillSelect(elements.fromSelect, monthOptions, String(state.startMonth));
    fillSelect(elements.toSelect, monthOptions, String(state.endMonth));

}

// Name: setupControls
// Desc: Fills every dropdown and connects each control to its handler.
// Precondition: state.data, state.session, state.unitId, and state.semester are set; elements is filled.
// Postcondition: The controls are ready; the Unit dropdown is shown only to Administrators.
function setupControls() {

    // Unit dropdown (Administrators only)
    if (state.session.role === ROLE_ADMIN) {
        const unitOptions = [];
        for (let i = 0; i < state.data.units.length; i++) {
            unitOptions.push({ value: state.data.units[i].id, label: state.data.units[i].name });
        }
        fillSelect(elements.unitSelect, unitOptions, state.unitId);
        elements.unitGroup.hidden = false;
    }

    // Semester dropdown
    const semesterOptions = [];
    for (let i = 0; i < state.data.semesters.length; i++) {
        semesterOptions.push({ value: state.data.semesters[i], label: state.data.semesters[i] });
    }
    fillSelect(elements.semesterSelect, semesterOptions, state.semester);

    // From and To dropdowns
    fillMonthSelects();

    // Source dropdown: "All sources" first, then the unit's sources
    const sourceOptions = [{ value: ALL_SOURCES_KEY, label: ALL_SOURCES_LABEL }];
    const sources = getPage().sources;
    for (let i = 0; i < sources.length; i++) {
        sourceOptions.push({ value: sources[i].id, label: sources[i].name });
    }
    fillSelect(elements.sourceSelect, sourceOptions, state.sourceId);

    // Connects each control to its handler function
    elements.unitSelect.addEventListener("change", handleUnitChange);
    elements.semesterSelect.addEventListener("change", handleSemesterChange);
    elements.fromSelect.addEventListener("change", handleFromChange);
    elements.toSelect.addEventListener("change", handleToChange);
    elements.sourceSelect.addEventListener("change", handleSourceChange);
    elements.exportCsvButton.addEventListener("click", handleExportCsvClick);
    elements.exportPdfButton.addEventListener("click", handleExportPdfClick);

}

// ===== Rendering =====

// Name: renderTitle
// Desc: Shows the unit's name as the page title.
// Precondition: state.data and state.unitId are set.
// Postcondition: The heading and the browser tab title show the unit's name.
function renderTitle() {

    const unitName = findUnit(state.unitId).name;

    elements.unitTitle.textContent = unitName;
    document.title = unitName + PAGE_TITLE_END;

}

// Name: renderCards
// Desc: Fills in the four key-number cards for the selected unit, months, and source.
// Precondition: state.data, state.unitId, state.semester, the month range, and state.sourceId are set.
// Postcondition: The four cards show current numbers. Student counts below the limit show as "<10".
function renderCards() {

    const page = getPage();
    const view = getView();
    const rangeKey = makeRangeKey(state.startMonth, state.endMonth);
    const enrollment = state.data.enrollment[state.semester];

    // Unique and repeat students come straight from the data for this exact range, never added up
    const unique = view.uniqueByRange[rangeKey];
    const repeat = view.repeatByRange[rangeKey];

    // Visits and the unit's own activity count can be added across months
    const visits = sumRange(view.visitsByMonth, state.startMonth, state.endMonth);
    const metric = sumRange(view.metricByMonth, state.startMonth, state.endMonth);

    // Unique students
    elements.kpiUnique.textContent = formatCount(unique);
    elements.kpiUniqueSub.textContent = SMALL_PERCENT_TEXT;
    if (!isSmallCount(unique)) {
        elements.kpiUniqueSub.textContent = formatPercent(unique / enrollment) + " of enrolled students";
    }

    // Visits
    elements.kpiVisits.textContent = formatNumber(visits);
    elements.kpiVisitsSub.textContent = NO_VALUE_TEXT;
    if (unique > 0) {
        elements.kpiVisitsSub.textContent = (visits / unique).toFixed(1) + " visits per student";
    }

    // Repeat students
    elements.kpiRepeat.textContent = formatCount(repeat);
    elements.kpiRepeatSub.textContent = SMALL_PERCENT_TEXT;
    if (!isSmallCount(repeat) && unique > 0) {
        elements.kpiRepeatSub.textContent = formatPercent(repeat / unique) + " of unique students";
    }

    // The unit's own activity count (its name comes from the data)
    elements.kpiMetricLabel.textContent = page.metricLabel;
    elements.kpiMetric.textContent = formatNumber(metric);
    elements.kpiMetricSub.textContent = METRIC_SUB_TEXT;

}

// Name: renderVisitsChart
// Desc: Draws the bar chart of visits for each month in the selected range.
// Precondition: state.data, state.unitId, state.semester, the month range, and state.sourceId are set.
// Postcondition: The chart shows one bar per selected month with its value above it.
function renderVisitsChart() {

    const colors = getThemeColors();
    const view = getView();
    const months = getPage().months;

    // Builds the labels and values for the selected months only
    const labels = [];
    const values = [];
    for (let i = state.startMonth; i <= state.endMonth; i++) {
        labels.push(getMonthName(months[i]));
        values.push(view.visitsByMonth[i]);
    }

    drawChart("visits", elements.visitsCanvas, {
        type: "bar",
        data: {
            labels: labels,
            datasets: [{
                data: values,
                backgroundColor: colors.bar
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: CHART_TOP_PADDING } },
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    ticks: { color: colors.text },
                    grid: { display: false }
                },
                y: {
                    beginAtZero: true,
                    ticks: { color: colors.text },
                    grid: { color: colors.grid }
                }
            }
        },
        plugins: [VALUE_LABEL_PLUGIN]
    });

}

// Name: getPopulationRowTexts
// Desc: Works out the text shown for one population: its students and its percent of the population.
//       Counts below the limit show as "<10" with no percent, so they cannot be worked out.
// Precondition: population is an entry from the view's populations list; rangeKey is the selected month range.
// Postcondition: Returns {students, percent}, both as display text. The table and the CSV export both use this,
//                so a hidden count can never leak into a file.
function getPopulationRowTexts(population, rangeKey) {

    const students = population.uniqueByRange[rangeKey];

    let percentText = SMALL_PERCENT_TEXT;
    if (!isSmallCount(students)) {
        percentText = formatPercent(students / population.enrolled);
    }

    const rowTexts = {
        students: formatCount(students),
        percent: percentText
    };

    return rowTexts;

}

// Name: renderPopulationTable
// Desc: Builds one table row per student population: its students and its share of the population.
//       Counts below the limit show as "<10" with no percent.
// Precondition: state.data, state.unitId, state.semester, the month range, and state.sourceId are set.
// Postcondition: The table body lists every population.
function renderPopulationTable() {

    const view = getView();
    const rangeKey = makeRangeKey(state.startMonth, state.endMonth);

    // Removes the old rows
    elements.populationTableBody.textContent = "";

    // Builds one row for each population
    for (let i = 0; i < view.populations.length; i++) {
        const population = view.populations[i];
        const rowTexts = getPopulationRowTexts(population, rangeKey);

        const row = document.createElement("tr");
        row.appendChild(makeCell("th", population.name, ""));
        row.appendChild(makeCell("td", rowTexts.students, "num"));
        row.appendChild(makeCell("td", rowTexts.percent, "num"));
        elements.populationTableBody.appendChild(row);
    }

}

// Name: renderEmptyState
// Desc: Shows "No data for this selection" instead of the chart and table when no students match.
// Precondition: state.data, state.unitId, state.semester, the month range, and state.sourceId are set.
// Postcondition: Returns true if the panels are empty (and hides the chart and table), otherwise false.
function renderEmptyState() {

    const rangeKey = makeRangeKey(state.startMonth, state.endMonth);
    const isEmpty = getView().uniqueByRange[rangeKey] === 0;

    elements.visitsEmpty.hidden = !isEmpty;
    elements.visitsBox.hidden = isEmpty;
    elements.populationEmpty.hidden = !isEmpty;
    elements.populationBox.hidden = isEmpty;

    return isEmpty;

}

// Name: renderAll
// Desc: Redraws everything on the page from the current state.
// Precondition: state.data is loaded and the state values are set.
// Postcondition: The title, cards, chart, and table match the selected unit, months, and source.
function renderAll() {

    renderTitle();
    renderCards();

    // Draws the chart and table only when there is data to show
    const isEmpty = renderEmptyState();
    if (!isEmpty) {
        renderVisitsChart();
        renderPopulationTable();
    }

}

// ===== Export =====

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

// Name: buildCsvText
// Desc: Builds the CSV of the population table for the selected unit, months, and source.
//       It uses the same display text as the table, so small counts are already hidden.
// Precondition: state.data, state.unitId, state.semester, the month range, and state.sourceId are set.
// Postcondition: Returns the whole CSV file as text.
function buildCsvText() {

    const view = getView();
    const rangeKey = makeRangeKey(state.startMonth, state.endMonth);
    const lines = [];

    // Header row
    const headerCells = [];
    for (let i = 0; i < CSV_HEADER.length; i++) {
        headerCells.push(escapeCsvCell(CSV_HEADER[i]));
    }
    lines.push(headerCells.join(","));

    // One row per population
    for (let i = 0; i < view.populations.length; i++) {
        const population = view.populations[i];
        const rowTexts = getPopulationRowTexts(population, rangeKey);
        const rowCells = [escapeCsvCell(population.name), escapeCsvCell(rowTexts.students), escapeCsvCell(rowTexts.percent)];
        lines.push(rowCells.join(","));
    }

    const csvText = lines.join(CSV_LINE_BREAK) + CSV_LINE_BREAK;

    return csvText;

}

// Name: getCsvFileName
// Desc: Builds a file name that says what the file holds, such as
//       retriever-essentials_Fall2026_Aug2026-Dec2026_all_populations.csv
// Precondition: state.data, state.unitId, state.semester, the month range, and state.sourceId are set.
// Postcondition: Returns the file name.
function getCsvFileName() {

    const months = getPage().months;
    const semesterText = state.semester.replace(" ", "");
    const fromText = months[state.startMonth].replace(" ", "");
    const toText = months[state.endMonth].replace(" ", "");

    const fileName = state.unitId + "_" + semesterText + "_" + fromText + "-" + toText + "_" + state.sourceId + "_populations.csv";

    return fileName;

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

// ===== Event handlers =====

// Name: handleUnitChange
// Desc: Runs when an Administrator picks a different unit.
// Precondition: setupControls has run.
// Postcondition: The page shows the chosen unit.
function handleUnitChange() {

    state.unitId = elements.unitSelect.value;
    renderAll();

}

// Name: handleSemesterChange
// Desc: Runs when the semester dropdown changes. The month range starts again at the whole semester.
// Precondition: setupControls has run.
// Postcondition: The page shows the chosen semester with all of its months.
function handleSemesterChange() {

    state.semester = elements.semesterSelect.value;
    state.startMonth = 0;
    state.endMonth = getPage().months.length - 1;

    fillMonthSelects();
    renderAll();

}

// Name: handleFromChange
// Desc: Runs when the From month changes. If it is after the To month, To moves to match.
// Precondition: setupControls has run.
// Postcondition: The month range is valid and the page shows it.
function handleFromChange() {

    state.startMonth = Number(elements.fromSelect.value);

    if (state.startMonth > state.endMonth) {
        state.endMonth = state.startMonth;
    }

    fillMonthSelects();
    renderAll();

}

// Name: handleToChange
// Desc: Runs when the To month changes. If it is before the From month, From moves to match.
// Precondition: setupControls has run.
// Postcondition: The month range is valid and the page shows it.
function handleToChange() {

    state.endMonth = Number(elements.toSelect.value);

    if (state.endMonth < state.startMonth) {
        state.startMonth = state.endMonth;
    }

    fillMonthSelects();
    renderAll();

}

// Name: handleSourceChange
// Desc: Runs when the Source dropdown changes.
// Precondition: setupControls has run.
// Postcondition: The page shows the chosen source.
function handleSourceChange() {

    state.sourceId = elements.sourceSelect.value;
    renderAll();

}

// Name: handleExportCsvClick
// Desc: Runs when "Download table (CSV)" is clicked.
// Precondition: setupControls has run.
// Postcondition: The population table is saved as a CSV file and the menu closes.
function handleExportCsvClick() {

    downloadTextFile(getCsvFileName(), buildCsvText(), CSV_MIME_TYPE);
    elements.exportMenu.open = false;

}

// Name: handleExportPdfClick
// Desc: Runs when "Download page (PDF)" is clicked. Opens the browser's print window, where
//       "Save as PDF" makes the file. The print styles hide the sidebar and the Export menu.
// Precondition: setupControls has run.
// Postcondition: The menu closes and the print window opens.
function handleExportPdfClick() {

    elements.exportMenu.open = false;
    window.print();

}

// Name: handleThemeChanged
// Desc: Runs after the theme button (in the shared shell) switches themes.
// Precondition: shell.js has applied the new theme.
// Postcondition: Charts are redrawn in the new theme's colors if data is loaded.
function handleThemeChanged() {

    // Charts read their colors when drawn, so they need to be redrawn
    if (state.data !== null) {
        renderAll();
    }

}

// ===== Start =====

// Name: init
// Desc: Starts the page: signs the user in through the shared shell, loads data, and draws everything.
// Precondition: The page and scripts (shell.js and common.js first) have finished loading.
// Postcondition: The unit page is shown, or the user is sent to login / shown "Access denied", or an
//                error message explains what went wrong.
async function init() {

    // Starts the shared shell (theme, session, sidebar). It returns false if the user cannot stay on this page
    const mayContinue = startShell(PAGE_ID, handleThemeChanged);
    if (!mayContinue) {
        return;
    }

    // Saves references to the page elements
    cacheElements();

    // Loads the data; shows an error and stops if it fails
    try {
        state.data = await loadData();
    } catch (error) {
        showError("The dashboard data could not be loaded. Open this page through a local server " +
            "(VS Code Live Server, or run: python -m http.server) instead of double-clicking the file. " +
            "Details: " + error.message);
        return;
    }

    // Starts on the most recent semester, the whole semester's months, and the user's unit
    state.session = getSession();
    state.unitId = getStartingUnitId();
    state.semester = state.data.semesters[state.data.semesters.length - 1];
    state.startMonth = 0;
    state.endMonth = getPage().months.length - 1;

    setupControls();
    renderAll();

}

init();
