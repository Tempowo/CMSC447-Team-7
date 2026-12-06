// Dean of Students Impact Dashboard - Engagement & Belonging page (S4)
// Shows the Engagement & Belonging programs (Mosaic, Graduate Student Life, Pride Center) side by side
// for a semester and a range of months. Administrators only.
// To use real data later, only DATA_URL (and the loadData function) should need to change.
// Shared helpers (number formatting, suppression of small counts, charts, CSV files) are in js/common.js.

// ===== Constants =====

const DATA_URL = "data/sample-data.json";
const PAGE_ID = "engagement";
const ALL_PROGRAMS_KEY = "all";
const ALL_PROGRAMS_LABEL = "All programs";
const ALL_SOURCES_KEY = "all";
const PROGRAM_CARD_CLASS = "program-card";
const CSV_HEADER = ["Program", "Students", "% of enrollment"];
const MULTI_PROGRAM_LABEL = "Reached by 2 or more programs";

// ===== State (everything that can change while the page is open) =====

// startMonth and endMonth are month positions inside the semester (0 is the first month)
const state = {
    data: null,
    semester: null,
    startMonth: 0,
    endMonth: 0,
    programId: ALL_PROGRAMS_KEY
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
    elements.semesterSelect = document.getElementById("semester-select");
    elements.fromSelect = document.getElementById("from-select");
    elements.toSelect = document.getElementById("to-select");
    elements.programSelect = document.getElementById("program-select");
    elements.exportMenu = document.getElementById("export-menu");
    elements.exportCsvButton = document.getElementById("export-csv");
    elements.exportPdfButton = document.getElementById("export-pdf");

    // Key number cards (the program cards are built later and placed before the overlap card)
    elements.programCards = document.getElementById("program-cards");
    elements.kpiMulti = document.getElementById("kpi-multi");
    elements.kpiMultiSub = document.getElementById("kpi-multi-sub");

    // Chart panel
    elements.trendEmpty = document.getElementById("trend-empty");
    elements.trendBox = document.getElementById("trend-box");
    elements.trendCanvas = document.getElementById("trend-chart");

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

// Name: findUnitName
// Desc: Finds a unit's name in the data by its id.
// Precondition: state.data is loaded; unitId is text.
// Postcondition: Returns the unit's name, or the id itself if there is no such unit.
function findUnitName(unitId) {

    let unitName = unitId;
    let isFound = false;

    // Looks through the units list until the id matches
    for (let i = 0; i < state.data.units.length && !isFound; i++) {

        if (state.data.units[i].id === unitId) {
            unitName = state.data.units[i].name;
            isFound = true;
        }

    }

    return unitName;

}

// Name: getProgramIds
// Desc: Gets the ids of the programs this page groups, for the selected semester.
// Precondition: state.data and state.semester are set.
// Postcondition: Returns a list of program ids, such as ["mosaic", "graduate-student-life", "pride-center"].
function getProgramIds() {

    const programIds = state.data.engagement[state.semester].programs;

    return programIds;

}

// Name: getMonths
// Desc: Gets the month labels of the selected semester (every program has the same months).
// Precondition: state.data and state.semester are set.
// Postcondition: Returns a list of labels such as ["Aug 2026", "Sep 2026"].
function getMonths() {

    const firstProgramId = getProgramIds()[0];
    const months = state.data.unitPages[state.semester][firstProgramId].months;

    return months;

}

// Name: getProgramUnique
// Desc: Gets one program's unique students for a range of months. The number comes straight from the
//       data for that exact range because unique counts cannot be added across months (BR-21).
// Precondition: programId is one of the page's programs; start <= end are month positions.
// Postcondition: Returns the number of unique students.
function getProgramUnique(programId, start, end) {

    const view = state.data.unitPages[state.semester][programId].data[ALL_SOURCES_KEY];
    const unique = view.uniqueByRange[makeRangeKey(start, end)];

    return unique;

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

// ===== Controls =====

// Name: fillMonthSelects
// Desc: Fills the From and To dropdowns with the semester's months and selects the current range.
// Precondition: state.data, state.semester, state.startMonth, and state.endMonth are set.
// Postcondition: Both dropdowns list every month and show the selected months.
function fillMonthSelects() {

    const months = getMonths();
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
// Precondition: state.data and state.semester are set; elements is filled.
// Postcondition: The controls are ready.
function setupControls() {

    // Semester dropdown
    const semesterOptions = [];
    for (let i = 0; i < state.data.semesters.length; i++) {
        semesterOptions.push({ value: state.data.semesters[i], label: state.data.semesters[i] });
    }
    fillSelect(elements.semesterSelect, semesterOptions, state.semester);

    // From and To dropdowns
    fillMonthSelects();

    // Program dropdown: "All programs" first, then each program
    const programOptions = [{ value: ALL_PROGRAMS_KEY, label: ALL_PROGRAMS_LABEL }];
    const programIds = getProgramIds();
    for (let i = 0; i < programIds.length; i++) {
        programOptions.push({ value: programIds[i], label: findUnitName(programIds[i]) });
    }
    fillSelect(elements.programSelect, programOptions, state.programId);

    // Connects each control to its handler function
    elements.semesterSelect.addEventListener("change", handleSemesterChange);
    elements.fromSelect.addEventListener("change", handleFromChange);
    elements.toSelect.addEventListener("change", handleToChange);
    elements.programSelect.addEventListener("change", handleProgramChange);
    elements.exportCsvButton.addEventListener("click", handleExportCsvClick);
    elements.exportPdfButton.addEventListener("click", handleExportPdfClick);

}

// ===== Rendering =====

// Name: getCountTexts
// Desc: Turns a student count into display text and its percent of the semester's enrollment.
//       Counts below the limit show as "<10" with no percent, so they cannot be worked out.
// Precondition: students is a whole number; state.semester is set.
// Postcondition: Returns {students, percent}, both as display text. The cards and the CSV export both
//                use this, so a hidden count can never leak into a file.
function getCountTexts(students) {

    const enrollment = state.data.enrollment[state.semester];
    let percentText = SMALL_PERCENT_TEXT;

    if (!isSmallCount(students)) {
        percentText = formatPercent(students / enrollment);
    }

    const countTexts = {
        students: formatCount(students),
        percent: percentText
    };

    return countTexts;

}

// Name: makeProgramCard
// Desc: Creates one key-number card for a program.
// Precondition: label and valueText are text; subText is the explanation line.
// Postcondition: Returns the new card element (not yet added to the page).
function makeProgramCard(label, valueText, subText) {

    const card = document.createElement("div");
    const heading = document.createElement("h2");
    const value = document.createElement("p");
    const sub = document.createElement("p");

    card.className = "card kpi " + PROGRAM_CARD_CLASS;
    heading.textContent = label;
    value.className = "kpi-value";
    value.textContent = valueText;
    sub.className = "kpi-sub";
    sub.textContent = subText;

    card.appendChild(heading);
    card.appendChild(value);
    card.appendChild(sub);

    return card;

}

// Name: removeProgramCards
// Desc: Removes the program cards from the page so they can be built again.
// Precondition: elements has been filled by cacheElements.
// Postcondition: Only the overlap card is left in the card row.
function removeProgramCards() {

    const oldCards = elements.programCards.getElementsByClassName(PROGRAM_CARD_CLASS);

    // The list updates as cards are removed, so always remove the first one
    while (oldCards.length > 0) {
        elements.programCards.removeChild(oldCards[0]);
    }

}

// Name: renderCards
// Desc: Fills in the key-number cards: one for each program, then the overlap card.
//       All cards stay visible when the Program filter is on one program.
// Precondition: state.data, state.semester, and the month range are set.
// Postcondition: The cards show current numbers. Student counts below the limit show as "<10".
function renderCards() {

    const programIds = getProgramIds();
    const rangeKey = makeRangeKey(state.startMonth, state.endMonth);

    // Rebuilds the program cards in front of the overlap card
    removeProgramCards();
    for (let i = 0; i < programIds.length; i++) {

        const unique = getProgramUnique(programIds[i], state.startMonth, state.endMonth);
        const texts = getCountTexts(unique);
        let subText = texts.percent;
        if (!isSmallCount(unique)) {
            subText = texts.percent + " of enrolled students";
        }

        const card = makeProgramCard(findUnitName(programIds[i]), texts.students, subText);
        elements.programCards.insertBefore(card, elements.programCards.lastElementChild);

    }

    // The overlap card comes straight from the data for this exact range (it cannot be added up)
    const multi = state.data.engagement[state.semester].multiProgramByRange[rangeKey];
    const multiTexts = getCountTexts(multi);
    elements.kpiMulti.textContent = multiTexts.students;
    elements.kpiMultiSub.textContent = SMALL_PERCENT_TEXT;
    if (!isSmallCount(multi)) {
        elements.kpiMultiSub.textContent = "Counted once in each program";
    }

}

// Name: getShownProgramIds
// Desc: Gets the programs the chart should draw: all of them, or only the one chosen in the Program filter.
// Precondition: state.data, state.semester, and state.programId are set.
// Postcondition: Returns a list of program ids.
function getShownProgramIds() {

    const allIds = getProgramIds();
    let shownIds = allIds;

    if (state.programId !== ALL_PROGRAMS_KEY) {
        shownIds = [state.programId];
    }

    return shownIds;

}

// Name: buildTrendDatasets
// Desc: Builds one chart line for each shown program. A month with fewer than 10 students becomes a gap
//       (null) so the small number cannot be read off the chart.
// Precondition: state.data, state.semester, the month range, and state.programId are set.
// Postcondition: Returns {datasets, hasPoints}; hasPoints is true if at least one month can be drawn.
function buildTrendDatasets() {

    const colors = getThemeColors();
    const allIds = getProgramIds();
    const shownIds = getShownProgramIds();
    const datasets = [];
    let hasPoints = false;

    for (let i = 0; i < shownIds.length; i++) {

        // A program keeps the same color and point shape even when only it is shown
        const styleIndex = allIds.indexOf(shownIds[i]);

        // Collects the program's unique students for each single month
        const counts = [];
        for (let month = state.startMonth; month <= state.endMonth; month++) {

            const unique = getProgramUnique(shownIds[i], month, month);
            if (isSmallCount(unique)) {
                counts.push(null);
            } else {
                counts.push(unique);
                hasPoints = true;
            }

        }

        datasets.push({
            label: findUnitName(shownIds[i]),
            data: counts,
            borderColor: colors.series[styleIndex % colors.series.length],
            backgroundColor: colors.series[styleIndex % colors.series.length],
            pointStyle: POINT_STYLES[styleIndex % POINT_STYLES.length],
            pointRadius: POINT_RADIUS,
            tension: LINE_TENSION,
            spanGaps: false
        });

    }

    const result = { datasets: datasets, hasPoints: hasPoints };

    return result;

}

// Name: renderTrendChart
// Desc: Draws the line chart of unique students per month, one line per shown program, or shows
//       "No data for this selection" if no month can be drawn.
// Precondition: state.data, state.semester, the month range, and state.programId are set.
// Postcondition: The chart (or the empty message) matches the selection.
function renderTrendChart() {

    const colors = getThemeColors();
    const months = getMonths();
    const trend = buildTrendDatasets();

    // Shows the empty message instead of the chart when nothing can be drawn
    elements.trendEmpty.hidden = trend.hasPoints;
    elements.trendBox.hidden = !trend.hasPoints;

    if (trend.hasPoints) {

        // Labels for the selected months only
        const labels = [];
        for (let i = state.startMonth; i <= state.endMonth; i++) {
            labels.push(getMonthName(months[i]));
        }

        drawChart("trend", elements.trendCanvas, {
            type: "line",
            data: {
                labels: labels,
                datasets: trend.datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: "bottom", labels: { color: colors.text, usePointStyle: true } }
                },
                scales: {
                    x: { ticks: { color: colors.text }, grid: { color: colors.grid } },
                    y: { beginAtZero: true, ticks: { color: colors.text }, grid: { color: colors.grid } }
                }
            }
        });

    }

}

// Name: renderAll
// Desc: Redraws everything on the page from the current state.
// Precondition: state.data is loaded and the state values are set.
// Postcondition: The cards and the chart match the selected semester, months, and program.
function renderAll() {

    renderCards();
    renderTrendChart();

}

// ===== Export =====

// Name: buildCsvText
// Desc: Builds the CSV of the key numbers (each program, then the overlap) for the selected semester and
//       months. It uses the same display text as the cards, so small counts are already hidden.
// Precondition: state.data, state.semester, and the month range are set.
// Postcondition: Returns the whole CSV file as text.
function buildCsvText() {

    const programIds = getProgramIds();
    const rangeKey = makeRangeKey(state.startMonth, state.endMonth);
    const lines = [];

    // Header row
    const headerCells = [];
    for (let i = 0; i < CSV_HEADER.length; i++) {
        headerCells.push(escapeCsvCell(CSV_HEADER[i]));
    }
    lines.push(headerCells.join(","));

    // One row per program
    for (let i = 0; i < programIds.length; i++) {
        const texts = getCountTexts(getProgramUnique(programIds[i], state.startMonth, state.endMonth));
        const rowCells = [escapeCsvCell(findUnitName(programIds[i])), escapeCsvCell(texts.students), escapeCsvCell(texts.percent)];
        lines.push(rowCells.join(","));
    }

    // The overlap row
    const multi = state.data.engagement[state.semester].multiProgramByRange[rangeKey];
    const multiTexts = getCountTexts(multi);
    const multiCells = [escapeCsvCell(MULTI_PROGRAM_LABEL), escapeCsvCell(multiTexts.students), escapeCsvCell(multiTexts.percent)];
    lines.push(multiCells.join(","));

    const csvText = lines.join(CSV_LINE_BREAK) + CSV_LINE_BREAK;

    return csvText;

}

// Name: getCsvFileName
// Desc: Builds a file name that says what the file holds, such as
//       engagement-belonging_Fall2026_Aug2026-Dec2026.csv
// Precondition: state.data, state.semester, and the month range are set.
// Postcondition: Returns the file name.
function getCsvFileName() {

    const months = getMonths();
    const semesterText = state.semester.replace(" ", "");
    const fromText = months[state.startMonth].replace(" ", "");
    const toText = months[state.endMonth].replace(" ", "");
    const fileName = "engagement-belonging_" + semesterText + "_" + fromText + "-" + toText + ".csv";

    return fileName;

}

// ===== Event handlers =====

// Name: handleSemesterChange
// Desc: Runs when the semester dropdown changes. The month range starts again at the whole semester.
// Precondition: setupControls has run.
// Postcondition: The page shows the chosen semester with all of its months.
function handleSemesterChange() {

    state.semester = elements.semesterSelect.value;
    state.startMonth = 0;
    state.endMonth = getMonths().length - 1;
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

// Name: handleProgramChange
// Desc: Runs when the Program dropdown changes. Only the chart changes; all cards stay visible.
// Precondition: setupControls has run.
// Postcondition: The chart shows the chosen program (or all programs).
function handleProgramChange() {

    state.programId = elements.programSelect.value;
    renderAll();

}

// Name: handleExportCsvClick
// Desc: Runs when "Download table (CSV)" is clicked.
// Precondition: setupControls has run.
// Postcondition: The key numbers are saved as a CSV file and the menu closes.
function handleExportCsvClick() {

    downloadTextFile(getCsvFileName(), buildCsvText(), CSV_MIME_TYPE);
    logCurrentUserAction(getSession(), "Exported data", getCsvFileName());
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
// Postcondition: The chart is redrawn in the new theme's colors if data is loaded.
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

    // Loads the data; shows an error and stops if it fails
    try {
        state.data = await loadData();
    } catch (error) {
        showError("The dashboard data could not be loaded. Open this page through a local server " +
            "(VS Code Live Server, or run: python -m http.server) instead of double-clicking the file. " +
            "Details: " + error.message);
        return;
    }

    // Starts on the most recent semester and the whole semester's months
    state.semester = state.data.semesters[state.data.semesters.length - 1];
    state.startMonth = 0;
    state.endMonth = getMonths().length - 1;

    setupControls();
    renderAll();

}

init();
