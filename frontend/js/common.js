// Dean of Students Impact Dashboard - shared helpers
// Used by the pages that show data: number formatting, dropdown and table helpers, loading a JSON
// file, the theme's chart colors, and chart drawing. Load this file after js/shell.js and before
// the page's own script.

// ===== Constants =====

const PERCENT_DECIMALS = 1;
const SERIES_COLOR_COUNT = 7;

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
