const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/18vBmPUGZdCi-udhoC0dJoq7SeQ3_4zVb_HmLyzPfKzc/export?format=csv";

const fields = {
  search: document.querySelector("#search-input"),
  code: document.querySelector("#code-input"),
  year: document.querySelector("#year-select"),
  type: document.querySelector("#type-select"),
  course: document.querySelector("#course-select"),
  advisor: document.querySelector("#advisor-select"),
  reset: document.querySelector("#reset-button"),
  status: document.querySelector("#status-line"),
  results: document.querySelector("#results"),
  empty: document.querySelector("#empty-state"),
  resultCount: document.querySelector("#result-count"),
  authorCount: document.querySelector("#author-count"),
  yearCount: document.querySelector("#year-count"),
  template: document.querySelector("#card-template"),
};

const state = {
  rows: [],
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        cell += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        i += 1;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function normalize(text) {
  return (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function sortByAuthor(items) {
  return [...items].sort((a, b) => {
    const authorCompare = (a.author || "").localeCompare(b.author || "", "it", {
      sensitivity: "base",
    });

    if (authorCompare !== 0) {
      return authorCompare;
    }

    return (a.title || "").localeCompare(b.title || "", "it", {
      sensitivity: "base",
    });
  });
}

function optionValues(items, key) {
  return [...new Set(items.map((item) => item[key]).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "it")
  );
}

function addOptions(select, items) {
  items.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.append(option);
  });
}

function detailRow(label, value) {
  if (!value) {
    return "";
  }

  return `
    <div>
      <dt>${label}</dt>
      <dd>${value}</dd>
    </div>
  `;
}

function renderResults(items) {
  fields.results.innerHTML = "";
  fields.empty.hidden = items.length > 0;
  const sortedItems = sortByAuthor(items);

  const authors = new Set();
  const years = new Set();

  sortedItems.forEach((item) => {
    authors.add(item.author);
    if (item.year) {
      years.add(item.year);
    }

    const card = fields.template.content.firstElementChild.cloneNode(true);
    card.querySelector(".card-code").textContent = item.code ? `ID ${item.code}` : "ID n.d.";
    card.querySelector(".card-year").textContent = item.year || "Anno n.d.";
    card.querySelector(".card-type").textContent = item.type || "Archivio";
    card.querySelector(".card-title").textContent = item.title || "Titolo non disponibile";
    card.querySelector(".card-author").textContent = item.author || "Autore non disponibile";
    card.querySelector(".card-details").innerHTML = [
      detailRow("Corso di laurea", item.course),
      detailRow("Relatore", item.advisor),
      detailRow("Correlatore", item.coAdvisor),
    ].join("");
    fields.results.append(card);
  });

  fields.resultCount.textContent = String(sortedItems.length);
  fields.authorCount.textContent = String(authors.size);
  fields.yearCount.textContent = String(years.size);
}

function filterRows() {
  const searchValue = normalize(fields.search.value);
  const codeValue = normalize(fields.code.value);
  const yearValue = fields.year.value;
  const typeValue = fields.type.value;
  const courseValue = fields.course.value;
  const advisorValue = fields.advisor.value;

  const filtered = state.rows.filter((item) => {
    const haystack = normalize(
      [item.code, item.author, item.title, item.year, item.type, item.course, item.advisor, item.coAdvisor].join(" ")
    );

    const matchesSearch = !searchValue || haystack.includes(searchValue);
    const matchesCode = !codeValue || normalize(item.code).includes(codeValue);
    const matchesYear = !yearValue || item.year === yearValue;
    const matchesType = !typeValue || item.type === typeValue;
    const matchesCourse = !courseValue || item.course === courseValue;
    const matchesAdvisor = !advisorValue || item.advisor === advisorValue;

    return matchesSearch && matchesCode && matchesYear && matchesType && matchesCourse && matchesAdvisor;
  });

  fields.status.textContent = `${filtered.length} risultati trovati nell'archivio live.`;
  renderResults(filtered);
}

function bindEvents() {
  [fields.search, fields.code, fields.year, fields.type, fields.course, fields.advisor].forEach((element) => {
    element.addEventListener("input", filterRows);
    element.addEventListener("change", filterRows);
  });

  fields.reset.addEventListener("click", () => {
    document.querySelector("#filters").reset();
    filterRows();
  });
}

function mapRows(csvRows) {
  const headers = csvRows[0].map((value) => value.trim());
  const headerIndex = {
    code: headers.indexOf("ID"),
    author: headers.indexOf("Autore"),
    title: headers.indexOf("Titolo"),
    year: headers.indexOf("Anno"),
    type: headers.indexOf("Tipo di tesi (Triennale/Magistrale)"),
    course: headers.indexOf("Corso di laurea"),
    advisor: headers.indexOf("Relatore"),
    coAdvisor: headers.indexOf("Correlatore"),
  };

  return csvRows
    .slice(1)
    .map((row) => ({
      code: (row[headerIndex.code] || "").trim(),
      author: (row[headerIndex.author] || "").trim(),
      title: (row[headerIndex.title] || "").trim(),
      year: (row[headerIndex.year] || "").trim(),
      type: (row[headerIndex.type] || "").trim(),
      course: (row[headerIndex.course] || "").trim(),
      advisor: (row[headerIndex.advisor] || "").trim(),
      coAdvisor: (row[headerIndex.coAdvisor] || "").trim(),
    }))
    .filter((item) => item.author || item.title);
}

async function loadArchive() {
  try {
    const response = await fetch(SHEET_CSV_URL);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const csv = await response.text();
    state.rows = mapRows(parseCsv(csv));

    addOptions(fields.year, optionValues(state.rows, "year"));
    addOptions(fields.type, optionValues(state.rows, "type"));
    addOptions(fields.course, optionValues(state.rows, "course"));
    addOptions(fields.advisor, optionValues(state.rows, "advisor"));

    fields.status.textContent = `${state.rows.length} tesi caricate nell'archivio.`;
    renderResults(state.rows);
  } catch (error) {
    fields.status.textContent =
      "Non sono riuscito a leggere il Google Sheet. Controlla che il foglio resti pubblico.";
    fields.empty.hidden = false;
    fields.empty.textContent =
      "Il collegamento al foglio non risponde in questo momento. Riprova tra poco.";
    console.error(error);
  }
}

bindEvents();
loadArchive();
