// Dean of Students Impact Dashboard - Administration page (S7)
// Administrators manage Users, Units, and Data sources, and read the Activity log.
// There is no server yet: the starting lists come from sample files, and every change is saved in this
// browser only (localStorage). A real server must check that the caller is an Administrator, validate
// every field again, and write the activity log itself.
// Shared helpers (JSON loading, dropdowns, table cells, CSV, saved admin data, activity log) are in js/common.js.

// ===== Constants =====

const PAGE_ID = "admin";
const USERS_URL = "data/sample-users.json";
const ADMIN_URL = "data/sample-admin.json";
const RULES_URL = "data/sample-upload-rules.json";

const TAB_USERS = "users";
const TAB_UNITS = "units";
const TAB_SOURCES = "sources";
const TAB_ACTIVITY = "activity";

const MODE_NONE = "none";
const MODE_ADD = "add";
const MODE_EDIT = "edit";

const FILE_TYPES = ["CSV", "XLS", "XLSX"];
const DEFAULT_REQUIRED_COLUMNS = ["student_key", "student_level"];
const DEFAULT_DATE_COLUMN = "visit_date";

const NO_VALUE_TEXT = "—";
const STATUS_ACTIVE_TEXT = "Active";
const STATUS_INACTIVE_TEXT = "Inactive";
const NO_UNIT_OPTION_LABEL = "Select a unit";
const NO_ROLE_OPTION_LABEL = "Select a role";

// Limits from the UI document (D14, D15, D19, D20)
const USERNAME_PATTERN = /^[A-Za-z0-9]+$/;
const PERSON_NAME_PATTERN = /^[\p{L}][\p{L} '’-]*$/u;
const UNIT_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 &-]*$/;
const SOURCE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 -]*$/;
const USERNAME_MAX = 32;
const NAME_MAX = 64;

const MESSAGE_USERNAME_EMPTY = "Enter a UMBC username.";
const MESSAGE_USERNAME_LONG = "Use 32 characters or fewer.";
const MESSAGE_USERNAME_CHARS = "Use letters and numbers only.";
const MESSAGE_USERNAME_TAKEN = "That username is already in use.";
const MESSAGE_FIRST_NAME_EMPTY = "Enter a first name.";
const MESSAGE_LAST_NAME_EMPTY = "Enter a last name.";
const MESSAGE_PERSON_NAME_LONG = "Use 64 characters or fewer.";
const MESSAGE_PERSON_NAME_CHARS = "Use letters, spaces, hyphens, and apostrophes only.";
const MESSAGE_ROLE_EMPTY = "Choose a role.";
const MESSAGE_UNIT_EMPTY = "Choose a unit.";
const MESSAGE_UNIT_NAME_EMPTY = "Enter a unit name.";
const MESSAGE_UNIT_NAME_LONG = "Use 64 characters or fewer.";
const MESSAGE_UNIT_NAME_CHARS = "Use letters, numbers, spaces, & and hyphens only.";
const MESSAGE_UNIT_NAME_TAKEN = "A unit with that name already exists.";
const MESSAGE_SOURCE_NAME_EMPTY = "Enter a source name.";
const MESSAGE_SOURCE_NAME_LONG = "Use 64 characters or fewer.";
const MESSAGE_SOURCE_NAME_CHARS = "Use letters, numbers, spaces, and hyphens only.";
const MESSAGE_SOURCE_NAME_TAKEN = "This unit already has a source with that name.";
const MESSAGE_TYPES_EMPTY = "Choose at least one file type.";
const MESSAGE_SELF_DEACTIVATE = "You cannot deactivate your own account.";
const MESSAGE_SAVE_FAILED = "Something went wrong. Try again.";

const USER_COLUMNS = ["Name", "UMBC username", "Role", "Unit", "Status", "Action"];
const UNIT_COLUMNS = ["Unit name", "Data sources", "Users", "Action"];
const SOURCE_COLUMNS = ["Source name", "Unit", "Accepted file types", "Action"];
const ACTIVITY_COLUMNS = ["Time", "User", "Action", "Details"];

const ACCESS_CSV_HEADERS = ["Name", "UMBC username", "Role", "Unit", "Status"];
const ACTIVITY_CSV_HEADERS = ["Time", "User", "Action", "Details"];
const ACCESS_CSV_FILE = "access-summary.csv";
const ACTIVITY_CSV_FILE = "activity-log.csv";

// ===== State (everything that can change while the page is open) =====

const state = {
    session: null,
    tab: TAB_USERS,
    mode: MODE_NONE,
    editKey: "",
    search: "",
    users: [],
    units: [],
    sources: [],
    seedActivity: [],
    touched: {},
    deactivateConfirmed: false
};

// ===== Page elements (looked up once by cacheElements, then reused) =====

const elements = {};

// Name: cacheElements
// Desc: Finds every page element the script needs and saves it in the elements object.
// Precondition: The page has finished loading (this script runs at the end of the body).
// Postcondition: elements holds a reference to each control, list, and form.
function cacheElements() {

    // Messages and layout
    elements.errorMessage = document.getElementById("error-message");
    elements.adminGrid = document.getElementById("admin-grid");
    elements.tabButtons = document.querySelectorAll(".tab");

    // List card
    elements.listTitle = document.getElementById("list-title");
    elements.searchGroup = document.getElementById("search-group");
    elements.userSearch = document.getElementById("user-search");
    elements.addButton = document.getElementById("add-button");
    elements.exportButton = document.getElementById("export-button");
    elements.listEmpty = document.getElementById("list-empty");
    elements.listBox = document.getElementById("list-box");
    elements.listCaption = document.getElementById("list-caption");
    elements.listHeadRow = document.getElementById("list-head-row");
    elements.listBody = document.getElementById("list-body");

    // Form card
    elements.formCard = document.getElementById("form-card");
    elements.formTitle = document.getElementById("form-title");
    elements.formPlaceholder = document.getElementById("form-placeholder");

    // User form
    elements.userForm = document.getElementById("user-form");
    elements.userUsername = document.getElementById("user-username");
    elements.userUsernameError = document.getElementById("user-username-error");
    elements.userFirstName = document.getElementById("user-first-name");
    elements.userFirstNameError = document.getElementById("user-first-name-error");
    elements.userLastName = document.getElementById("user-last-name");
    elements.userLastNameError = document.getElementById("user-last-name-error");
    elements.userRole = document.getElementById("user-role");
    elements.userRoleError = document.getElementById("user-role-error");
    elements.userUnit = document.getElementById("user-unit");
    elements.userUnitError = document.getElementById("user-unit-error");
    elements.userActive = document.getElementById("user-active");
    elements.userActiveError = document.getElementById("user-active-error");
    elements.userFormError = document.getElementById("user-form-error");
    elements.userSave = document.getElementById("user-save");

    // Unit form
    elements.unitForm = document.getElementById("unit-form");
    elements.unitName = document.getElementById("unit-name");
    elements.unitNameError = document.getElementById("unit-name-error");
    elements.unitFormError = document.getElementById("unit-form-error");
    elements.unitSave = document.getElementById("unit-save");

    // Data source form
    elements.sourceForm = document.getElementById("source-form");
    elements.sourceName = document.getElementById("source-name");
    elements.sourceNameError = document.getElementById("source-name-error");
    elements.sourceUnit = document.getElementById("source-unit");
    elements.sourceUnitError = document.getElementById("source-unit-error");
    elements.sourceTypeBoxes = document.getElementsByName("file-type");
    elements.sourceTypesError = document.getElementById("source-types-error");
    elements.sourceFormError = document.getElementById("source-form-error");
    elements.sourceSave = document.getElementById("source-save");

    // Deactivate confirmation dialog
    elements.deactivateDialog = document.getElementById("deactivate-dialog");
    elements.deactivateText = document.getElementById("deactivate-text");
    elements.deactivateConfirm = document.getElementById("deactivate-confirm");
    elements.deactivateCancel = document.getElementById("deactivate-cancel");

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

// Name: findIndexByField
// Desc: Finds the position of the first record in a list whose field matches a value.
// Precondition: list is a list of objects; fieldName is text; value is what to look for.
// Postcondition: Returns the position, or -1 if there is no match.
function findIndexByField(list, fieldName, value) {

    let foundIndex = -1;

    for (let i = 0; i < list.length && foundIndex === -1; i++) {

        if (list[i][fieldName] === value) {
            foundIndex = i;
        }

    }

    return foundIndex;

}

// Name: findUnitName
// Desc: Finds a unit's name by its id.
// Precondition: state.units is loaded; unitId is text or null.
// Postcondition: Returns the unit's name, or a dash if there is no unit.
function findUnitName(unitId) {

    let unitName = NO_VALUE_TEXT;
    const unitIndex = findIndexByField(state.units, "id", unitId);

    if (unitIndex !== -1) {
        unitName = state.units[unitIndex].name;
    }

    return unitName;

}

// Name: isSameText
// Desc: Checks that two pieces of text are the same ignoring capital letters.
// Precondition: first and second are text.
// Postcondition: Returns true if they match when both are lower-cased.
function isSameText(first, second) {

    const isSame = first.toLowerCase() === second.toLowerCase();

    return isSame;

}

// Name: hasErrors
// Desc: Checks whether any message in an errors object is not empty.
// Precondition: errors is an object whose values are text ("" means no error).
// Postcondition: Returns true if at least one field has an error.
function hasErrors(errors) {

    const fieldNames = Object.keys(errors);
    let foundError = false;

    for (let i = 0; i < fieldNames.length; i++) {

        if (errors[fieldNames[i]] !== "") {
            foundError = true;
        }

    }

    return foundError;

}

// Name: makeSlug
// Desc: Turns a name into a lowercase id with dashes ("Student Life" becomes "student-life").
// Precondition: text is text.
// Postcondition: Returns the id text (may be empty if the text has no letters or numbers).
function makeSlug(text) {

    const dashed = text.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const slug = dashed.replace(/^-+/, "").replace(/-+$/, "");

    return slug;

}

// Name: makeUniqueId
// Desc: Builds an id from a name that no record in the list already uses (adds -2, -3, ... if needed).
// Precondition: baseText is the name (or a prefix plus name); list is a list of records with an id field.
// Postcondition: Returns an id that is not in the list.
function makeUniqueId(baseText, list) {

    let baseId = makeSlug(baseText);
    if (baseId === "") {
        baseId = "item";
    }

    let candidate = baseId;
    let counter = 2;

    // Tries baseId, then baseId-2, baseId-3, ... until one is free
    while (findIndexByField(list, "id", candidate) !== -1) {
        candidate = baseId + "-" + counter;
        counter = counter + 1;
    }

    return candidate;

}

// Name: setFieldError
// Desc: Shows or clears the one-line error under a field and the red outline on the field.
// Precondition: input is the field (or null for a group); errorElement is the paragraph under it; message is "" to clear.
// Postcondition: The error text and outline match the message.
function setFieldError(input, errorElement, message) {

    errorElement.textContent = message;
    errorElement.hidden = message === "";

    if (input !== null) {

        if (message === "") {
            input.classList.remove("invalid");
            input.removeAttribute("aria-invalid");
        } else {
            input.classList.add("invalid");
            input.setAttribute("aria-invalid", "true");
        }

    }

}

// Name: pickShownError
// Desc: Gives the error for a field only after the person has left it (or tried to save).
// Precondition: fieldName is a data-field name; errors is the object from a getXErrors function.
// Postcondition: Returns the message to show, or "" if the field has not been touched yet.
function pickShownError(fieldName, errors) {

    let shown = "";

    if (state.touched[fieldName] === true) {
        shown = errors[fieldName];
    }

    return shown;

}

// Name: touchFields
// Desc: Marks fields as touched so their errors are shown.
// Precondition: fieldNames is a list of data-field names.
// Postcondition: state.touched has each name set to true.
function touchFields(fieldNames) {

    for (let i = 0; i < fieldNames.length; i++) {
        state.touched[fieldNames[i]] = true;
    }

}

// ===== Data =====

// Name: loadAdminPageData
// Desc: Downloads the sample users, units, activity, and data sources, then replaces the lists with the
//       ones saved in this browser by an earlier visit to this page.
// Precondition: The page is served by a web server (not opened by double-clicking the file).
// Postcondition: state.users, state.units, state.sources, and state.seedActivity are filled, or an error is thrown.
async function loadAdminPageData() {

    // The shared loader downloads and parses each file
    const usersFile = await loadJson(USERS_URL);
    const adminFile = await loadJson(ADMIN_URL);
    const rulesFile = await loadJson(RULES_URL);

    state.users = usersFile.users;
    state.units = adminFile.units;
    state.seedActivity = adminFile.activity;
    state.sources = rulesFile.sources;

    // Lists saved by this page win over the sample files
    const saved = loadAdminData();
    if (saved !== null) {
        state.users = saved.users;
        state.units = saved.units;
        state.sources = saved.sources;
    }

}

// Name: commitChanges
// Desc: Saves new lists in this browser and writes an activity log entry. The page's lists change only
//       if the save worked.
// Precondition: The three lists are the full new lists; action and detail are text for the log.
// Postcondition: Returns true if saved (state updated and logged), false if the browser would not store it.
function commitChanges(newUsers, newUnits, newSources, action, detail) {

    const isSaved = saveAdminData({ users: newUsers, units: newUnits, sources: newSources });

    if (isSaved) {
        state.users = newUsers;
        state.units = newUnits;
        state.sources = newSources;
        addActivityEntry(getUploaderName(state.session), action, detail);
    }

    return isSaved;

}

// ===== Lists =====

// Name: sortUsersByName
// Desc: Comparison function for sort: last name, then first name.
// Precondition: a and b are user objects.
// Postcondition: Returns a negative number if a comes first, positive if b does, 0 if the same.
function sortUsersByName(a, b) {

    let order = a.lastName.localeCompare(b.lastName);

    if (order === 0) {
        order = a.firstName.localeCompare(b.firstName);
    }

    return order;

}

// Name: sortByName
// Desc: Comparison function for sort: by the name field.
// Precondition: a and b are units or data sources.
// Postcondition: Returns a negative number if a comes first, positive if b does, 0 if the same.
function sortByName(a, b) {

    const order = a.name.localeCompare(b.name);

    return order;

}

// Name: sortNewestFirst
// Desc: Comparison function for sort: more recent activity first.
// Precondition: a and b are activity entries with an "at" time.
// Postcondition: Returns a negative number if a is newer, positive if b is newer, 0 if the same.
function sortNewestFirst(a, b) {

    const difference = new Date(b.at).getTime() - new Date(a.at).getTime();

    return difference;

}

// Name: getVisibleUsers
// Desc: Gets the users whose name or username contains the search text, sorted by name.
// Precondition: state.users is loaded; state.search is the typed text.
// Postcondition: Returns a list of user objects (all users if the search is empty).
function getVisibleUsers() {

    const searchText = state.search.trim().toLowerCase();
    const visibleUsers = [];

    for (let i = 0; i < state.users.length; i++) {

        const user = state.users[i];
        const fullName = (user.firstName + " " + user.lastName).toLowerCase();
        const matchesName = fullName.indexOf(searchText) !== -1;
        const matchesUsername = user.username.toLowerCase().indexOf(searchText) !== -1;

        if (searchText === "" || matchesName || matchesUsername) {
            visibleUsers.push(user);
        }

    }

    visibleUsers.sort(sortUsersByName);

    return visibleUsers;

}

// Name: getActivityEntries
// Desc: Gets the sample activity plus the entries saved in this browser, newest first.
// Precondition: state.seedActivity is loaded.
// Postcondition: Returns a list of activity entries.
function getActivityEntries() {

    const entries = state.seedActivity.concat(loadSavedActivity());

    entries.sort(sortNewestFirst);

    return entries;

}

// Name: countByField
// Desc: Counts the records in a list whose field matches a value.
// Precondition: list is a list of objects; fieldName is text; value is what to match.
// Postcondition: Returns the count.
function countByField(list, fieldName, value) {

    let total = 0;

    for (let i = 0; i < list.length; i++) {

        if (list[i][fieldName] === value) {
            total = total + 1;
        }

    }

    return total;

}

// ===== Rendering: list =====

// Name: makeEditCell
// Desc: Creates the Action cell with an Edit button that remembers which record it belongs to.
// Precondition: recordKey is the record's username or id; recordLabel is its name (for screen readers).
// Postcondition: Returns the new cell (not yet added to the page).
function makeEditCell(recordKey, recordLabel) {

    const cell = makeCell("td", "", "");
    const button = document.createElement("button");

    button.type = "button";
    button.className = "link-button";
    button.textContent = "Edit";
    button.dataset.key = recordKey;
    button.setAttribute("aria-label", "Edit " + recordLabel);
    cell.appendChild(button);

    return cell;

}

// Name: makeUserRow
// Desc: Creates one table row for a user.
// Precondition: user is a user object.
// Postcondition: Returns the new row (not yet added to the page).
function makeUserRow(user) {

    const row = document.createElement("tr");
    let statusText = STATUS_ACTIVE_TEXT;
    let statusClass = "status-active";

    if (!user.isActive) {
        statusText = STATUS_INACTIVE_TEXT;
        statusClass = "tag-inactive";
    }

    row.appendChild(makeCell("td", getUploaderName(user), ""));
    row.appendChild(makeCell("td", user.username, ""));
    row.appendChild(makeCell("td", user.role, ""));
    row.appendChild(makeCell("td", findUnitName(user.unitId), ""));
    row.appendChild(makeCell("td", statusText, statusClass));
    row.appendChild(makeEditCell(user.username, getUploaderName(user)));

    return row;

}

// Name: makeUnitRow
// Desc: Creates one table row for a unit, with how many data sources and users it has.
// Precondition: unit is a unit object.
// Postcondition: Returns the new row (not yet added to the page).
function makeUnitRow(unit) {

    const row = document.createElement("tr");
    const sourceCount = countByField(state.sources, "unitId", unit.id);
    const userCount = countByField(state.users, "unitId", unit.id);

    row.appendChild(makeCell("td", unit.name, ""));
    row.appendChild(makeCell("td", formatNumber(sourceCount), "num"));
    row.appendChild(makeCell("td", formatNumber(userCount), "num"));
    row.appendChild(makeEditCell(unit.id, unit.name));

    return row;

}

// Name: makeSourceRow
// Desc: Creates one table row for a data source.
// Precondition: source is a data source object.
// Postcondition: Returns the new row (not yet added to the page).
function makeSourceRow(source) {

    const row = document.createElement("tr");

    row.appendChild(makeCell("td", source.name, ""));
    row.appendChild(makeCell("td", findUnitName(source.unitId), ""));
    row.appendChild(makeCell("td", source.acceptedFileTypes.join(", "), ""));
    row.appendChild(makeEditCell(source.id, source.name));

    return row;

}

// Name: makeActivityRow
// Desc: Creates one table row for an activity log entry.
// Precondition: entry is {at, actor, action, detail}.
// Postcondition: Returns the new row (not yet added to the page).
function makeActivityRow(entry) {

    const row = document.createElement("tr");

    row.appendChild(makeCell("td", formatDateTime(entry.at), "nowrap"));
    row.appendChild(makeCell("td", entry.actor, ""));
    row.appendChild(makeCell("td", entry.action, ""));
    row.appendChild(makeCell("td", entry.detail, ""));

    return row;

}

// Name: renderHead
// Desc: Draws the table's column headings.
// Precondition: columnNames is a list of heading texts.
// Postcondition: The heading row has one header cell per name ("Data sources" and "Users" counts are right-aligned).
function renderHead(columnNames) {

    elements.listHeadRow.textContent = "";

    for (let i = 0; i < columnNames.length; i++) {

        const header = makeCell("th", columnNames[i], "");
        header.scope = "col";
        elements.listHeadRow.appendChild(header);

    }

}

// Name: getTabSettings
// Desc: Gets the words and column headings for the selected tab.
// Precondition: state.tab is one of the TAB_ constants.
// Postcondition: Returns {title, columns, addText, emptyText}.
function getTabSettings() {

    let settings = { title: "Users", columns: USER_COLUMNS, addText: "+ Add user", emptyText: "No users match your search." };

    if (state.tab === TAB_UNITS) {
        settings = { title: "Units", columns: UNIT_COLUMNS, addText: "+ Add unit", emptyText: "No units yet." };
    } else if (state.tab === TAB_SOURCES) {
        settings = { title: "Data sources", columns: SOURCE_COLUMNS, addText: "+ Add source", emptyText: "No data sources yet." };
    } else if (state.tab === TAB_ACTIVITY) {
        settings = { title: "Activity log", columns: ACTIVITY_COLUMNS, addText: "", emptyText: "No activity yet." };
    }

    return settings;

}

// Name: buildRows
// Desc: Builds the table rows for the selected tab.
// Precondition: state is loaded; state.tab is set.
// Postcondition: Returns a list of row elements (not yet added to the page).
function buildRows() {

    const rows = [];
    let sortedList = [];

    if (state.tab === TAB_USERS) {

        sortedList = getVisibleUsers();
        for (let i = 0; i < sortedList.length; i++) {
            rows.push(makeUserRow(sortedList[i]));
        }

    } else if (state.tab === TAB_UNITS) {

        sortedList = state.units.slice();
        sortedList.sort(sortByName);
        for (let i = 0; i < sortedList.length; i++) {
            rows.push(makeUnitRow(sortedList[i]));
        }

    } else if (state.tab === TAB_SOURCES) {

        sortedList = state.sources.slice();
        sortedList.sort(sortByName);
        for (let i = 0; i < sortedList.length; i++) {
            rows.push(makeSourceRow(sortedList[i]));
        }

    } else {

        sortedList = getActivityEntries();
        for (let i = 0; i < sortedList.length; i++) {
            rows.push(makeActivityRow(sortedList[i]));
        }

    }

    return rows;

}

// Name: renderList
// Desc: Draws the left card for the selected tab: title, buttons, headings, and rows (or the empty message).
// Precondition: state is loaded; elements is filled.
// Postcondition: The list card matches state.tab and the search text.
function renderList() {

    const settings = getTabSettings();
    const rows = buildRows();
    const isUsers = state.tab === TAB_USERS;
    const isActivity = state.tab === TAB_ACTIVITY;

    elements.listTitle.textContent = settings.title;
    elements.listCaption.textContent = settings.title;

    // Toolbar: search only for Users, Add for everything but the log, Export for Users and the log
    elements.searchGroup.hidden = !isUsers;
    elements.addButton.hidden = isActivity;
    elements.addButton.textContent = settings.addText;
    elements.exportButton.hidden = !(isUsers || isActivity);
    if (isActivity) {
        elements.exportButton.textContent = "Export activity log";
    } else {
        elements.exportButton.textContent = "Export access summary";
    }

    // Rebuilds the table
    renderHead(settings.columns);
    elements.listBody.textContent = "";
    for (let i = 0; i < rows.length; i++) {
        elements.listBody.appendChild(rows[i]);
    }

    elements.listEmpty.textContent = settings.emptyText;
    elements.listEmpty.hidden = rows.length > 0;
    elements.listBox.hidden = rows.length === 0;

}

// Name: renderTabs
// Desc: Marks the selected tab (bold with the gold underline comes from CSS through aria-selected).
// Precondition: elements.tabButtons is filled.
// Postcondition: Exactly one tab has aria-selected="true".
function renderTabs() {

    for (let i = 0; i < elements.tabButtons.length; i++) {

        const button = elements.tabButtons[i];
        let selectedText = "false";

        if (button.dataset.tab === state.tab) {
            selectedText = "true";
        }

        button.setAttribute("aria-selected", selectedText);

    }

}

// ===== Forms: showing and hiding =====

// Name: hideAllForms
// Desc: Hides the three forms and clears any form-level error.
// Precondition: elements is filled.
// Postcondition: No form is visible.
function hideAllForms() {

    elements.userForm.hidden = true;
    elements.unitForm.hidden = true;
    elements.sourceForm.hidden = true;
    elements.userFormError.hidden = true;
    elements.unitFormError.hidden = true;
    elements.sourceFormError.hidden = true;

}

// Name: fillUserSelects
// Desc: Fills the Role and Unit dropdowns of the user form.
// Precondition: state.units is loaded.
// Postcondition: Role lists the two roles; Unit lists every unit (plus a "Select a unit" entry).
function fillUserSelects() {

    const roleOptions = [
        { value: "", label: NO_ROLE_OPTION_LABEL },
        { value: ROLE_STAFF, label: ROLE_STAFF },
        { value: ROLE_ADMIN, label: ROLE_ADMIN }
    ];
    const unitOptions = makeUnitOptions();

    fillSelect(elements.userRole, roleOptions, "");
    fillSelect(elements.userUnit, unitOptions, "");

}

// Name: makeUnitOptions
// Desc: Builds the dropdown options for choosing a unit.
// Precondition: state.units is loaded.
// Postcondition: Returns [{value, label}] starting with "Select a unit", then every unit by name.
function makeUnitOptions() {

    const options = [{ value: "", label: NO_UNIT_OPTION_LABEL }];
    const sortedUnits = state.units.slice();

    sortedUnits.sort(sortByName);
    for (let i = 0; i < sortedUnits.length; i++) {
        options.push({ value: sortedUnits[i].id, label: sortedUnits[i].name });
    }

    return options;

}

// Name: openUserForm
// Desc: Fills the user form for adding (blank) or editing (the chosen user) and shows it.
// Precondition: state.mode is MODE_ADD or MODE_EDIT; state.editKey is the username when editing.
// Postcondition: The user form is visible with its fields set and no errors shown.
function openUserForm() {

    let user = { username: "", firstName: "", lastName: "", role: "", unitId: "", isActive: true };
    const isEdit = state.mode === MODE_EDIT;

    if (isEdit) {
        user = state.users[findIndexByField(state.users, "username", state.editKey)];
    }

    // The unit list may have changed, so the dropdowns are refilled each time
    fillUserSelects();

    elements.userUsername.value = user.username;
    elements.userFirstName.value = user.firstName;
    elements.userLastName.value = user.lastName;
    elements.userRole.value = user.role;
    elements.userUnit.value = user.unitId || "";
    elements.userActive.checked = user.isActive;

    // The username is the person's identity, so it cannot change on an existing user
    elements.userUsername.disabled = isEdit;

    // An administrator cannot change their own role (they could lock everyone out)
    elements.userRole.disabled = isEdit && user.username === state.session.username;

    elements.formTitle.textContent = "Add user";
    if (isEdit) {
        elements.formTitle.textContent = "Edit user";
    }

    elements.userForm.hidden = false;
    refreshUserForm();

}

// Name: openUnitForm
// Desc: Fills the unit form for adding or editing and shows it.
// Precondition: state.mode is MODE_ADD or MODE_EDIT; state.editKey is the unit id when editing.
// Postcondition: The unit form is visible with no errors shown.
function openUnitForm() {

    let unitName = "";

    if (state.mode === MODE_EDIT) {
        unitName = state.units[findIndexByField(state.units, "id", state.editKey)].name;
    }

    elements.unitName.value = unitName;
    elements.formTitle.textContent = "Add unit";
    if (state.mode === MODE_EDIT) {
        elements.formTitle.textContent = "Edit unit";
    }

    elements.unitForm.hidden = false;
    refreshUnitForm();

}

// Name: openSourceForm
// Desc: Fills the data source form for adding or editing and shows it.
// Precondition: state.mode is MODE_ADD or MODE_EDIT; state.editKey is the source id when editing.
// Postcondition: The data source form is visible with no errors shown.
function openSourceForm() {

    let source = { name: "", unitId: "", acceptedFileTypes: [] };

    if (state.mode === MODE_EDIT) {
        source = state.sources[findIndexByField(state.sources, "id", state.editKey)];
    }

    fillSelect(elements.sourceUnit, makeUnitOptions(), source.unitId);
    elements.sourceName.value = source.name;

    // Ticks the file types this source accepts
    for (let i = 0; i < elements.sourceTypeBoxes.length; i++) {
        elements.sourceTypeBoxes[i].checked = source.acceptedFileTypes.indexOf(elements.sourceTypeBoxes[i].value) !== -1;
    }

    elements.formTitle.textContent = "Add data source";
    if (state.mode === MODE_EDIT) {
        elements.formTitle.textContent = "Edit data source";
    }

    elements.sourceForm.hidden = false;
    refreshSourceForm();

}

// Name: renderForm
// Desc: Shows the form for the selected tab (or the hint when no record is chosen, or nothing on the log tab).
// Precondition: state.tab, state.mode, and state.editKey are set.
// Postcondition: The form card matches the state.
function renderForm() {

    const isActivity = state.tab === TAB_ACTIVITY;

    hideAllForms();
    state.touched = {};

    // The log has no form, so the list takes the full width
    elements.formCard.hidden = isActivity;
    elements.adminGrid.classList.toggle("admin-grid-single", isActivity);

    elements.formPlaceholder.hidden = state.mode !== MODE_NONE;
    if (state.mode === MODE_NONE) {
        elements.formTitle.textContent = "Details";
    } else if (state.tab === TAB_USERS) {
        openUserForm();
    } else if (state.tab === TAB_UNITS) {
        openUnitForm();
    } else if (state.tab === TAB_SOURCES) {
        openSourceForm();
    }

}

// Name: renderAll
// Desc: Redraws the tabs, the list, and the form.
// Precondition: state is loaded.
// Postcondition: The whole page matches the state.
function renderAll() {

    renderTabs();
    renderList();
    renderForm();

}

// ===== Forms: validation =====

// Name: getPersonNameError
// Desc: Checks a first or last name against D15.
// Precondition: text is what was typed; emptyMessage is the message for a blank field.
// Postcondition: Returns "" if fine, otherwise a one-line message.
function getPersonNameError(text, emptyMessage) {

    const trimmed = text.trim();
    let message = "";

    if (trimmed === "") {
        message = emptyMessage;
    } else if (trimmed.length > NAME_MAX) {
        message = MESSAGE_PERSON_NAME_LONG;
    } else if (!PERSON_NAME_PATTERN.test(trimmed)) {
        message = MESSAGE_PERSON_NAME_CHARS;
    }

    return message;

}

// Name: getUsernameError
// Desc: Checks the username against D14 (required, 1-32, letters and numbers, not used by another user).
// Precondition: state.users is loaded; text is what was typed.
// Postcondition: Returns "" if fine, otherwise a one-line message.
function getUsernameError(text) {

    const trimmed = text.trim();
    let message = "";
    let isTaken = false;

    // Another user (not the one being edited) may already have this username
    for (let i = 0; i < state.users.length; i++) {

        const isOther = state.users[i].username !== state.editKey || state.mode === MODE_ADD;
        if (isOther && isSameText(state.users[i].username, trimmed)) {
            isTaken = true;
        }

    }

    if (trimmed === "") {
        message = MESSAGE_USERNAME_EMPTY;
    } else if (trimmed.length > USERNAME_MAX) {
        message = MESSAGE_USERNAME_LONG;
    } else if (!USERNAME_PATTERN.test(trimmed)) {
        message = MESSAGE_USERNAME_CHARS;
    } else if (isTaken) {
        message = MESSAGE_USERNAME_TAKEN;
    }

    return message;

}

// Name: getUserErrors
// Desc: Checks every field of the user form.
// Precondition: The user form is open.
// Postcondition: Returns {username, firstName, lastName, role, unit}; each is "" or a message.
function getUserErrors() {

    const role = elements.userRole.value;
    let unitMessage = "";
    let roleMessage = "";

    if (role === "") {
        roleMessage = MESSAGE_ROLE_EMPTY;
    }

    // Only Unit Staff need a unit
    if (role === ROLE_STAFF && elements.userUnit.value === "") {
        unitMessage = MESSAGE_UNIT_EMPTY;
    }

    const errors = {
        username: getUsernameError(elements.userUsername.value),
        firstName: getPersonNameError(elements.userFirstName.value, MESSAGE_FIRST_NAME_EMPTY),
        lastName: getPersonNameError(elements.userLastName.value, MESSAGE_LAST_NAME_EMPTY),
        role: roleMessage,
        unit: unitMessage
    };

    return errors;

}

// Name: refreshUserForm
// Desc: Shows the errors for touched fields, sets the Unit dropdown for the role, and enables Save only
//       when every field is valid.
// Precondition: The user form is open.
// Postcondition: The form's errors and Save button match what is typed.
function refreshUserForm() {

    const role = elements.userRole.value;

    // Administrators have no unit: the dropdown is cleared and locked
    if (role === ROLE_ADMIN) {
        elements.userUnit.value = "";
        elements.userUnit.disabled = true;
    } else {
        elements.userUnit.disabled = false;
    }

    const errors = getUserErrors();

    setFieldError(elements.userUsername, elements.userUsernameError, pickShownError("username", errors));
    setFieldError(elements.userFirstName, elements.userFirstNameError, pickShownError("firstName", errors));
    setFieldError(elements.userLastName, elements.userLastNameError, pickShownError("lastName", errors));
    setFieldError(elements.userRole, elements.userRoleError, pickShownError("role", errors));
    setFieldError(elements.userUnit, elements.userUnitError, pickShownError("unit", errors));

    elements.userSave.disabled = hasErrors(errors);

}

// Name: getUnitNameError
// Desc: Checks a unit name against D19 (required, 1-64, letters/numbers/spaces/&/hyphens, unique).
// Precondition: state.units is loaded; text is what was typed.
// Postcondition: Returns "" if fine, otherwise a one-line message.
function getUnitNameError(text) {

    const trimmed = text.trim();
    let message = "";
    let isTaken = false;

    for (let i = 0; i < state.units.length; i++) {

        const isOther = state.units[i].id !== state.editKey || state.mode === MODE_ADD;
        if (isOther && isSameText(state.units[i].name, trimmed)) {
            isTaken = true;
        }

    }

    if (trimmed === "") {
        message = MESSAGE_UNIT_NAME_EMPTY;
    } else if (trimmed.length > NAME_MAX) {
        message = MESSAGE_UNIT_NAME_LONG;
    } else if (!UNIT_NAME_PATTERN.test(trimmed)) {
        message = MESSAGE_UNIT_NAME_CHARS;
    } else if (isTaken) {
        message = MESSAGE_UNIT_NAME_TAKEN;
    }

    return message;

}

// Name: refreshUnitForm
// Desc: Shows the unit name error (once touched) and enables Save only when the name is valid.
// Precondition: The unit form is open.
// Postcondition: The form's error and Save button match what is typed.
function refreshUnitForm() {

    const errors = { name: getUnitNameError(elements.unitName.value) };

    setFieldError(elements.unitName, elements.unitNameError, pickShownError("name", errors));
    elements.unitSave.disabled = hasErrors(errors);

}

// Name: getCheckedFileTypes
// Desc: Reads which file type boxes are ticked.
// Precondition: The data source form is open.
// Postcondition: Returns a list such as ["CSV", "XLSX"] in the order CSV, XLS, XLSX.
function getCheckedFileTypes() {

    const types = [];

    for (let i = 0; i < elements.sourceTypeBoxes.length; i++) {

        if (elements.sourceTypeBoxes[i].checked) {
            types.push(elements.sourceTypeBoxes[i].value);
        }

    }

    return types;

}

// Name: getSourceNameError
// Desc: Checks a source name against D20 (required, 1-64, letters/numbers/spaces/hyphens, unique within the unit).
// Precondition: state.sources is loaded; text is what was typed; unitId is the chosen unit ("" if none yet).
// Postcondition: Returns "" if fine, otherwise a one-line message.
function getSourceNameError(text, unitId) {

    const trimmed = text.trim();
    let message = "";
    let isTaken = false;

    for (let i = 0; i < state.sources.length; i++) {

        const isOther = state.sources[i].id !== state.editKey || state.mode === MODE_ADD;
        const isSameUnit = state.sources[i].unitId === unitId;
        if (isOther && isSameUnit && isSameText(state.sources[i].name, trimmed)) {
            isTaken = true;
        }

    }

    if (trimmed === "") {
        message = MESSAGE_SOURCE_NAME_EMPTY;
    } else if (trimmed.length > NAME_MAX) {
        message = MESSAGE_SOURCE_NAME_LONG;
    } else if (!SOURCE_NAME_PATTERN.test(trimmed)) {
        message = MESSAGE_SOURCE_NAME_CHARS;
    } else if (isTaken) {
        message = MESSAGE_SOURCE_NAME_TAKEN;
    }

    return message;

}

// Name: getSourceErrors
// Desc: Checks every field of the data source form.
// Precondition: The data source form is open.
// Postcondition: Returns {name, unit, types}; each is "" or a message.
function getSourceErrors() {

    const unitId = elements.sourceUnit.value;
    let unitMessage = "";
    let typesMessage = "";

    if (unitId === "") {
        unitMessage = MESSAGE_UNIT_EMPTY;
    }

    if (getCheckedFileTypes().length === 0) {
        typesMessage = MESSAGE_TYPES_EMPTY;
    }

    const errors = {
        name: getSourceNameError(elements.sourceName.value, unitId),
        unit: unitMessage,
        types: typesMessage
    };

    return errors;

}

// Name: refreshSourceForm
// Desc: Shows the errors for touched fields and enables Save only when every field is valid.
// Precondition: The data source form is open.
// Postcondition: The form's errors and Save button match what is chosen.
function refreshSourceForm() {

    const errors = getSourceErrors();

    setFieldError(elements.sourceName, elements.sourceNameError, pickShownError("name", errors));
    setFieldError(elements.sourceUnit, elements.sourceUnitError, pickShownError("unit", errors));
    setFieldError(null, elements.sourceTypesError, pickShownError("types", errors));
    elements.sourceSave.disabled = hasErrors(errors);

}

// Name: refreshCurrentForm
// Desc: Refreshes whichever form is open.
// Precondition: state.tab and state.mode are set.
// Postcondition: The open form's errors and Save button are up to date.
function refreshCurrentForm() {

    if (state.mode !== MODE_NONE) {

        if (state.tab === TAB_USERS) {
            refreshUserForm();
        } else if (state.tab === TAB_UNITS) {
            refreshUnitForm();
        } else if (state.tab === TAB_SOURCES) {
            refreshSourceForm();
        }

    }

}

// ===== Forms: saving =====

// Name: describeUser
// Desc: Writes a short description of a user for the activity log, such as "amorgan (Administrator)".
// Precondition: user is a user object.
// Postcondition: Returns the text.
function describeUser(user) {

    let description = user.username + " (" + user.role;

    if (user.unitId !== null) {
        description = description + ", " + user.unitName;
    }

    description = description + ")";

    return description;

}

// Name: readUserForm
// Desc: Builds a user object from the user form.
// Precondition: The user form is open and valid.
// Postcondition: Returns the user object (unitId and unitName are null for Administrators).
function readUserForm() {

    const role = elements.userRole.value;
    let unitId = null;
    let unitName = null;

    if (role === ROLE_STAFF) {
        unitId = elements.userUnit.value;
        unitName = findUnitName(unitId);
    }

    const user = {
        username: elements.userUsername.value.trim(),
        firstName: elements.userFirstName.value.trim(),
        lastName: elements.userLastName.value.trim(),
        role: role,
        unitId: unitId,
        isActive: elements.userActive.checked,
        unitName: unitName
    };

    return user;

}

// Name: saveUser
// Desc: Adds or updates a user from the form and logs it.
// Precondition: The user form is valid; state.mode and state.editKey say whether this is an add or an edit.
// Postcondition: Returns true if saved, false if the browser would not store it.
function saveUser() {

    const user = readUserForm();
    const newUsers = state.users.slice();
    let action = "Added user";
    let detail = describeUser(user);

    if (state.mode === MODE_ADD) {

        newUsers.push(user);

    } else {

        const index = findIndexByField(newUsers, "username", state.editKey);
        const wasActive = newUsers[index].isActive;
        newUsers[index] = user;

        // Names the kind of change in the log
        action = "Edited user";
        if (wasActive && !user.isActive) {
            action = "Deactivated user";
        } else if (!wasActive && user.isActive) {
            action = "Reactivated user";
        }

    }

    const isSaved = commitChanges(newUsers, state.units, state.sources, action, detail);

    return isSaved;

}

// Name: saveUnit
// Desc: Adds or renames a unit from the form and logs it. A rename also updates the unit name kept on its users.
// Precondition: The unit form is valid; state.mode and state.editKey say whether this is an add or an edit.
// Postcondition: Returns true if saved, false if the browser would not store it.
function saveUnit() {

    const newName = elements.unitName.value.trim();
    const newUnits = state.units.slice();
    let newUsers = state.users;
    let action = "Added unit";
    let detail = newName;

    if (state.mode === MODE_ADD) {

        newUnits.push({ id: makeUniqueId(newName, state.units), name: newName });

    } else {

        const index = findIndexByField(newUnits, "id", state.editKey);
        const oldName = newUnits[index].name;

        newUnits[index] = { id: newUnits[index].id, name: newName };
        newUsers = renameUnitOnUsers(state.editKey, newName);
        action = "Renamed unit";
        detail = oldName + " to " + newName;

    }

    const isSaved = commitChanges(newUsers, newUnits, state.sources, action, detail);

    return isSaved;

}

// Name: renameUnitOnUsers
// Desc: Makes a copy of the users list with the unit name updated on each user in that unit.
// Precondition: unitId is the unit's id; newName is its new name.
// Postcondition: Returns a new list (the loaded users are not changed).
function renameUnitOnUsers(unitId, newName) {

    const newUsers = [];

    for (let i = 0; i < state.users.length; i++) {

        const user = Object.assign({}, state.users[i]);

        if (user.unitId === unitId) {
            user.unitName = newName;
        }

        newUsers.push(user);

    }

    return newUsers;

}

// Name: saveSource
// Desc: Adds or updates a data source from the form and logs it. A new source gets the default
//       placeholder columns; an edited one keeps its columns.
// Precondition: The data source form is valid; state.mode and state.editKey say whether this is an add or an edit.
// Postcondition: Returns true if saved, false if the browser would not store it.
function saveSource() {

    const name = elements.sourceName.value.trim();
    const unitId = elements.sourceUnit.value;
    const types = getCheckedFileTypes();
    const newSources = state.sources.slice();
    let action = "Added data source";

    if (state.mode === MODE_ADD) {

        newSources.push({
            id: makeUniqueId(unitId + "-" + name, state.sources),
            name: name,
            unitId: unitId,
            dateColumn: DEFAULT_DATE_COLUMN,
            acceptedFileTypes: types,
            requiredColumns: DEFAULT_REQUIRED_COLUMNS.slice()
        });

    } else {

        const index = findIndexByField(newSources, "id", state.editKey);
        newSources[index] = Object.assign({}, newSources[index], { name: name, unitId: unitId, acceptedFileTypes: types });
        action = "Edited data source";

    }

    const detail = name + " (" + findUnitName(unitId) + "; " + types.join(", ") + ")";
    const isSaved = commitChanges(state.users, state.units, newSources, action, detail);

    return isSaved;

}

// Name: finishSave
// Desc: After a save attempt: on success closes the form and redraws; on failure shows the save error.
// Precondition: isSaved is the result of a save function; formErrorElement is the form's error paragraph.
// Postcondition: The page shows the result.
function finishSave(isSaved, formErrorElement) {

    if (isSaved) {

        state.mode = MODE_NONE;
        state.editKey = "";
        renderAll();

    } else {

        formErrorElement.textContent = MESSAGE_SAVE_FAILED;
        formErrorElement.hidden = false;

    }

}

// ===== CSV export =====

// Name: buildCsvText
// Desc: Builds CSV text from a heading row and data rows, making every value safe for spreadsheets.
// Precondition: headers is a list of text; rows is a list of lists of text.
// Postcondition: Returns the CSV text.
function buildCsvText(headers, rows) {

    const lines = [];
    const headerCells = [];

    for (let i = 0; i < headers.length; i++) {
        headerCells.push(escapeCsvCell(headers[i]));
    }
    lines.push(headerCells.join(","));

    for (let r = 0; r < rows.length; r++) {

        const cells = [];
        for (let c = 0; c < rows[r].length; c++) {
            cells.push(escapeCsvCell(rows[r][c]));
        }
        lines.push(cells.join(","));

    }

    const csvText = lines.join(CSV_LINE_BREAK) + CSV_LINE_BREAK;

    return csvText;

}

// Name: exportAccessSummary
// Desc: Downloads a CSV listing every user with role, unit, and status (not affected by the search box).
// Precondition: state.users is loaded.
// Postcondition: The browser downloads access-summary.csv.
function exportAccessSummary() {

    const sortedUsers = state.users.slice();
    const rows = [];

    sortedUsers.sort(sortUsersByName);

    for (let i = 0; i < sortedUsers.length; i++) {

        const user = sortedUsers[i];
        let statusText = STATUS_ACTIVE_TEXT;

        if (!user.isActive) {
            statusText = STATUS_INACTIVE_TEXT;
        }

        rows.push([getUploaderName(user), user.username, user.role, findUnitName(user.unitId), statusText]);

    }

    downloadTextFile(ACCESS_CSV_FILE, buildCsvText(ACCESS_CSV_HEADERS, rows), CSV_MIME_TYPE);

}

// Name: exportActivityLog
// Desc: Downloads a CSV of the whole activity log, newest first.
// Precondition: state.seedActivity is loaded.
// Postcondition: The browser downloads activity-log.csv.
function exportActivityLog() {

    const entries = getActivityEntries();
    const rows = [];

    for (let i = 0; i < entries.length; i++) {
        rows.push([formatDateTime(entries[i].at), entries[i].actor, entries[i].action, entries[i].detail]);
    }

    downloadTextFile(ACTIVITY_CSV_FILE, buildCsvText(ACTIVITY_CSV_HEADERS, rows), CSV_MIME_TYPE);

}

// ===== Event handlers =====

// Name: handleTabClick
// Desc: Runs when a tab is clicked. Switches the list and closes any open form.
// Precondition: setupControls has run; event is the click event.
// Postcondition: The page shows the chosen tab.
function handleTabClick(event) {

    const button = event.target.closest(".tab");

    if (button !== null) {
        state.tab = button.dataset.tab;
        state.mode = MODE_NONE;
        state.editKey = "";
        renderAll();
    }

}

// Name: handleSearchInput
// Desc: Runs as the person types in Search users. Filters the list as they type.
// Precondition: setupControls has run.
// Postcondition: The table shows only matching users.
function handleSearchInput() {

    state.search = elements.userSearch.value;
    renderList();

}

// Name: handleAddClick
// Desc: Runs when the "+ Add" button is clicked. Opens a blank form for the current tab.
// Precondition: setupControls has run.
// Postcondition: The form is open in add mode.
function handleAddClick() {

    state.mode = MODE_ADD;
    state.editKey = "";
    renderForm();

}

// Name: handleExportClick
// Desc: Runs when the Export button is clicked. Exports the access summary or the activity log, by tab.
// Precondition: setupControls has run.
// Postcondition: The browser downloads a CSV.
function handleExportClick() {

    if (state.tab === TAB_ACTIVITY) {
        exportActivityLog();
    } else {
        exportAccessSummary();
    }

}

// Name: handleListClick
// Desc: Runs when anything in the table is clicked. If it was an Edit button, opens that record's form.
// Precondition: setupControls has run; event is the click event.
// Postcondition: The form is open in edit mode, or nothing happens.
function handleListClick(event) {

    const button = event.target.closest("button[data-key]");

    if (button !== null) {
        state.mode = MODE_EDIT;
        state.editKey = button.dataset.key;
        renderForm();
    }

}

// Name: handleFormBlur
// Desc: Runs when a field loses focus. Marks it touched so its error can show.
// Precondition: setupControls has run; event is the focusout event.
// Postcondition: The field's error (if any) is shown.
function handleFormBlur(event) {

    const fieldName = event.target.dataset.field;

    if (fieldName !== undefined) {
        state.touched[fieldName] = true;
        refreshCurrentForm();
    }

}

// Name: handleFormChange
// Desc: Runs when a field changes (typing, choosing, ticking). Handles the Active box specially, then
//       refreshes the form.
// Precondition: setupControls has run; event is the input or change event.
// Postcondition: The form's errors and Save button are up to date.
function handleFormChange(event) {

    // The Active box fires both input and change; only change is used so the dialog opens once
    if (event.target.id === "user-active" && event.type === "change") {
        handleActiveChange();
    }

    // Choosing a file type counts as touching the group
    if (event.target.name === "file-type") {
        state.touched.types = true;
    }

    refreshCurrentForm();

}

// Name: handleActiveChange
// Desc: Runs when the Active box changes in the user form. Unchecking it for an existing user asks for
//       confirmation; unchecking your own account is refused.
// Precondition: The user form is open.
// Postcondition: The box is unchanged, or unchecked with the confirmation dialog open.
function handleActiveChange() {

    setFieldError(null, elements.userActiveError, "");

    if (state.mode === MODE_EDIT && !elements.userActive.checked) {

        const user = state.users[findIndexByField(state.users, "username", state.editKey)];

        if (user.username === state.session.username) {

            // You cannot lock yourself out
            elements.userActive.checked = true;
            setFieldError(null, elements.userActiveError, MESSAGE_SELF_DEACTIVATE);

        } else if (user.isActive) {

            state.deactivateConfirmed = false;
            elements.deactivateText.textContent = "Deactivate " + getUploaderName(user) +
                "? They will lose access at their next action.";
            elements.deactivateDialog.showModal();

        }

    }

}

// Name: handleDeactivateConfirmClick
// Desc: Runs when Deactivate is clicked in the dialog. The box stays unchecked until Save user is clicked.
// Precondition: The dialog is open.
// Postcondition: The dialog closes with the box unchecked.
function handleDeactivateConfirmClick() {

    state.deactivateConfirmed = true;
    elements.deactivateDialog.close();

}

// Name: handleDeactivateCancelClick
// Desc: Runs when Cancel is clicked in the dialog.
// Precondition: The dialog is open.
// Postcondition: The dialog closes (the close handler re-checks the box).
function handleDeactivateCancelClick() {

    elements.deactivateDialog.close();

}

// Name: handleDeactivateClose
// Desc: Runs whenever the dialog closes (Deactivate, Cancel, or Escape). Anything but Deactivate puts the box back.
// Precondition: setupControls has run.
// Postcondition: The Active box is checked again unless the person confirmed.
function handleDeactivateClose() {

    if (!state.deactivateConfirmed) {
        elements.userActive.checked = true;
    }

    state.deactivateConfirmed = false;

}

// Name: handleCancelClick
// Desc: Runs when a form's Cancel button is clicked. Closes the form without saving.
// Precondition: setupControls has run; event is the click event.
// Postcondition: No form is open.
function handleCancelClick(event) {

    if (event.target.dataset.cancel === "true") {
        state.mode = MODE_NONE;
        state.editKey = "";
        renderForm();
    }

}

// Name: handleUserSubmit
// Desc: Runs when Save user is submitted. Shows every error, or saves.
// Precondition: setupControls has run; event is the submit event.
// Postcondition: The user is saved and the form closes, or errors are shown.
function handleUserSubmit(event) {

    event.preventDefault();
    touchFields(["username", "firstName", "lastName", "role", "unit"]);
    refreshUserForm();

    if (!elements.userSave.disabled) {
        finishSave(saveUser(), elements.userFormError);
    }

}

// Name: handleUnitSubmit
// Desc: Runs when Save unit is submitted. Shows the error, or saves.
// Precondition: setupControls has run; event is the submit event.
// Postcondition: The unit is saved and the form closes, or the error is shown.
function handleUnitSubmit(event) {

    event.preventDefault();
    touchFields(["name"]);
    refreshUnitForm();

    if (!elements.unitSave.disabled) {
        finishSave(saveUnit(), elements.unitFormError);
    }

}

// Name: handleSourceSubmit
// Desc: Runs when Save source is submitted. Shows every error, or saves.
// Precondition: setupControls has run; event is the submit event.
// Postcondition: The source is saved and the form closes, or errors are shown.
function handleSourceSubmit(event) {

    event.preventDefault();
    touchFields(["name", "unit", "types"]);
    refreshSourceForm();

    if (!elements.sourceSave.disabled) {
        finishSave(saveSource(), elements.sourceFormError);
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

// Name: setupControls
// Desc: Connects every control to its handler.
// Precondition: elements is filled.
// Postcondition: The page responds to clicks, typing, and form submits.
function setupControls() {

    const forms = [elements.userForm, elements.unitForm, elements.sourceForm];

    // Tabs, list card, and dialog
    document.querySelector(".tabs").addEventListener("click", handleTabClick);
    elements.userSearch.addEventListener("input", handleSearchInput);
    elements.addButton.addEventListener("click", handleAddClick);
    elements.exportButton.addEventListener("click", handleExportClick);
    elements.listBody.addEventListener("click", handleListClick);
    elements.deactivateConfirm.addEventListener("click", handleDeactivateConfirmClick);
    elements.deactivateCancel.addEventListener("click", handleDeactivateCancelClick);
    elements.deactivateDialog.addEventListener("close", handleDeactivateClose);

    // Every form shares the same blur, change, and cancel handlers
    for (let i = 0; i < forms.length; i++) {
        forms[i].addEventListener("focusout", handleFormBlur);
        forms[i].addEventListener("input", handleFormChange);
        forms[i].addEventListener("change", handleFormChange);
        forms[i].addEventListener("click", handleCancelClick);
    }

    elements.userForm.addEventListener("submit", handleUserSubmit);
    elements.unitForm.addEventListener("submit", handleUnitSubmit);
    elements.sourceForm.addEventListener("submit", handleSourceSubmit);

}

// Name: init
// Desc: Starts the page: signs the user in through the shared shell (Administrators only), loads the data,
//       and draws the Users tab.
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
        await loadAdminPageData();
    } catch (error) {
        showError("The administration data could not be loaded. Open this page through a local server " +
            "(VS Code Live Server, or run: python -m http.server) instead of double-clicking the file. " +
            "Details: " + error.message);
        return;
    }

    setupControls();
    renderAll();

}

init();
